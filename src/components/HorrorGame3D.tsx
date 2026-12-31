import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { VignetteShader } from 'three/examples/jsm/shaders/VignetteShader.js';
import {
  Check,
  Copy,
  Eye,
  Flame,
  Flashlight,
  KeyRound,
  Mic,
  MicOff,
  Radio,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { HorrorAudioEngine } from '../horror/audio';
import { buildKaliHaveliWorld, type BuiltHaveliWorld, type WorldInteractable } from '../horror/mansionBuilder';
import {
  createCustomizableSurvivor,
  createKamlaGhostEntity,
  loadCharacterGlbAssets,
  type ArticulatedActor,
} from '../horror/models';
import { HorrorMultiplayerClient } from '../horror/multiplayerClient';
import {
  HEADGEAR_OPTIONS,
  LEVEL_CONFIGS,
  SUIT_THEMES,
  TORCH_SKINS,
  VOICE_CALLOUTS,
  type CharacterConfig,
  type LevelId,
  type NetworkPlayerState,
  type PlayerProfile,
  type RoomSharedWorld,
  type RoomSnapshot,
  type VoiceMode,
} from '../horror/types';

const PROFILE_STORAGE_KEY = 'kali_haveli_profile_v1';

function generateFriendId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'KH-';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function loadSavedProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlayerProfile;
    if (!parsed?.name) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveProfile(p: PlayerProfile) {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore storage quota errors
  }
}

const DEFAULT_CHAR_CONFIG: CharacterConfig = {
  baseModel: 'soldier',
  suitTheme: 'midnight',
  headgear: 'nvg',
  torchSkin: 'tactical',
  emote: 'ready',
};

type GameScreen = 'name-setup' | 'lobby' | 'cutscene' | 'playing' | 'escaped' | 'failed';

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();

export function HorrorGame3D() {
  const saved = useMemo(() => loadSavedProfile(), []);
  const [screen, setScreen] = useState<GameScreen>(saved ? 'lobby' : 'name-setup');
  const [nameInput, setNameInput] = useState(saved?.name || '');
  const [profile, setProfile] = useState<PlayerProfile>(
    saved || {
      name: 'Hunter',
      friendId: generateFriendId(),
      config: DEFAULT_CHAR_CONFIG,
    }
  );

  // Lobby & Multiplayer state
  const [playMode, setPlayMode] = useState<'offline' | 'online'>('offline');
  const [levelId, setLevelId] = useState<LevelId>(1);
  const [rightTab, setRightTab] = useState<'customize' | 'voice'>('customize');
  const [voiceMode, setVoiceMode] = useState<VoiceMode>('mic-proximity');
  const [micActive, setMicActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [audioMuted, setAudioMuted] = useState(false);
  const [pttHeld, setPttHeld] = useState(false);
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [roomState, setRoomState] = useState<RoomSnapshot | null>(null);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);

  // In-Game HUD State
  const [cutsceneLine, setCutsceneLine] = useState('');
  const [cutsceneSpeaker, setCutsceneSpeaker] = useState('KALI HAVELI');
  const [hudState, setHudState] = useState({
    hp: 100,
    stamina: 100,
    battery: 100,
    flashlightOn: true,
    uvOn: false,
    cameraView: 'first' as 'first' | 'third',
    keys: 0,
    keysNeeded: 3,
    ritualsBurned: 0,
    ritualsCarried: 0,
    ritualsNeeded: 0,
    hasFuse: false,
    powerRestored: false,
    gateUnlocked: false,
    ghostDist: 30,
    ghostState: 'patrol' as RoomSharedWorld['ghostState'],
    promptLabel: '',
    holdProgress: 0,
    banner: '',
    calloutFeed: [] as { id: number; from: string; text: string }[],
    outcomeReason: '',
    downed: false,
  });
  const [showCommsDrawer, setShowCommsDrawer] = useState(false);

  // Refs for stable 3D loop (prevent React re-renders tearing down WebGL)
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HorrorAudioEngine | null>(null);
  const mpClientRef = useRef<HorrorMultiplayerClient | null>(null);
  const screenRef = useRef<GameScreen>(screen);
  const playModeRef = useRef(playMode);
  const levelIdRef = useRef<LevelId>(levelId);
  const profileRef = useRef(profile);
  const roomRef = useRef<RoomSnapshot | null>(roomState);
  const voiceModeRef = useRef(voiceMode);
  const pttRef = useRef(pttHeld);
  const micActiveRef = useRef(micActive);
  const audioMutedRef = useRef(audioMuted);

  screenRef.current = screen;
  playModeRef.current = playMode;
  levelIdRef.current = levelId;
  profileRef.current = profile;
  roomRef.current = roomState;
  voiceModeRef.current = voiceMode;
  pttRef.current = pttHeld;
  micActiveRef.current = micActive;
  audioMutedRef.current = audioMuted;

  // Input & Game Simulation Mutable Refs
  const keysPressed = useRef<Record<string, boolean>>({});
  const touchMove = useRef({ x: 0, y: 0, sprint: false });
  const touchInteractHold = useRef(false);
  const cameraYawPitch = useRef({ yaw: 0, pitch: -0.03, lobbyYaw: 0.14 });
  const cameraModeRef = useRef<'first' | 'third'>('first');
  const localSim = useRef({
    px: 0,
    py: 0,
    pz: 7.2,
    hp: 100,
    stamina: 100,
    battery: 100,
    flashlightOn: true,
    uvOn: false,
    downed: false,
    downedTimer: 25,
    keys: 0,
    ritualsBurned: 0,
    ritualsCarried: 0,
    hasFuse: false,
    powerRestored: false,
    gateUnlocked: false,
    holdSec: 0,
    ghostX: 0,
    ghostY: 0,
    ghostZ: -18,
    ghostYaw: 0,
    ghostState: 'patrol' as RoomSharedWorld['ghostState'],
    ghostWpIdx: 0,
    stunTimer: 0,
    attackCooldown: 0,
    cutsceneElapsed: 0,
    bannerTimer: 0,
    bannerText: '',
    lastNetSync: 0,
    lastGhostSync: 0,
    nextLightningAt: 9,
    stormFlash: 0,
  });

  const localActorRef = useRef<ArticulatedActor | null>(null);
  const remoteActorsRef = useRef<Map<string, { actor: ArticulatedActor; targetX: number; targetY: number; targetZ: number; targetYaw: number; anim: NetworkPlayerState['anim']; flashlightOn: boolean; uvOn: boolean; labelEl: HTMLDivElement }>>(new Map());
  const worldRef = useRef<BuiltHaveliWorld | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const ghostRef = useRef<ReturnType<typeof createKamlaGhostEntity> | null>(null);
  const glbAssetsRef = useRef<Awaited<ReturnType<typeof loadCharacterGlbAssets>> | null>(null);
  const rebuildWorldRef = useRef<((lvl: LevelId) => void) | null>(null);

  const showBanner = useCallback((msg: string, dur = 3.2) => {
    localSim.current.bannerText = msg;
    localSim.current.bannerTimer = dur;
  }, []);

  const pushCalloutFeed = useCallback((from: string, text: string) => {
    setHudState((prev) => ({
      ...prev,
      calloutFeed: [...prev.calloutFeed.slice(-3), { id: Date.now() + Math.random(), from, text }],
    }));
  }, []);

  // Initialize Audio + Multiplayer Client once
  useEffect(() => {
    const audio = new HorrorAudioEngine();
    audioRef.current = audio;

    const mp = new HorrorMultiplayerClient({
      onRoomState: (room) => {
        setRoomState(room);
        if (!room) return;
        setLevelId(room.levelId);
        // Sync world items from server room snapshot
        const w = worldRef.current;
        if (w) {
          for (const item of w.interactables) {
            if (room.world.collectedIds.includes(item.id) && !item.collected) {
              item.collected = true;
              item.mesh.visible = false;
            }
          }
        }
        const myId = mp.playerId;
        const myCarried = myId ? room.world.ritualsCarriedBy[myId] || 0 : 0;
        localSim.current.keys = room.world.keysCollected;
        localSim.current.ritualsBurned = room.world.ritualsBurned;
        localSim.current.ritualsCarried = myCarried;
        localSim.current.powerRestored = room.world.powerRestored;
        localSim.current.gateUnlocked = room.world.gateUnlocked;

        if (room.phase === 'cutscene' && screenRef.current !== 'cutscene') {
          startGameplayState(room.levelId, false);
        } else if (room.phase === 'playing' && screenRef.current !== 'playing') {
          startGameplayState(room.levelId, true);
        } else if (room.phase === 'escaped') {
          setHudState((prev) => ({ ...prev, outcomeReason: room.outcomeReason || 'You escaped Kali Haveli!' }));
          setScreen('escaped');
        } else if (room.phase === 'failed') {
          setHudState((prev) => ({ ...prev, outcomeReason: room.outcomeReason || 'Kamla claimed the squad.' }));
          setScreen('failed');
        }
      },
      onPlayerMoved: (p) => {
        const entry = remoteActorsRef.current.get(p.playerId);
        if (entry) {
          entry.targetX = p.x;
          entry.targetY = p.y;
          entry.targetZ = p.z;
          entry.targetYaw = p.yaw;
          entry.anim = p.anim;
          entry.flashlightOn = p.flashlightOn;
          entry.uvOn = p.uvOn;
        }
        setRoomState((prev) =>
          prev
            ? {
                ...prev,
                players: prev.players.map((existing) => (existing.playerId === p.playerId ? p : existing)),
              }
            : prev
        );
      },
      onGhostSynced: (world) => {
        localSim.current.ghostX = world.ghostX;
        localSim.current.ghostY = world.ghostY;
        localSim.current.ghostZ = world.ghostZ;
        localSim.current.ghostYaw = world.ghostYaw;
        localSim.current.ghostState = world.ghostState;
      },
      onWorldUpdated: (world, actorName, eventKind) => {
        const w = worldRef.current;
        if (w) {
          for (const item of w.interactables) {
            if (world.collectedIds.includes(item.id) && !item.collected) {
              item.collected = true;
              item.mesh.visible = false;
            }
          }
        }
        const myId = mp.playerId;
        localSim.current.keys = world.keysCollected;
        localSim.current.ritualsBurned = world.ritualsBurned;
        localSim.current.ritualsCarried = myId ? world.ritualsCarriedBy[myId] || 0 : 0;
        localSim.current.powerRestored = world.powerRestored;
        localSim.current.gateUnlocked = world.gateUnlocked;
        if (eventKind === 'key') showBanner(`${actorName} found a Haveli Key!`);
        else if (eventKind === 'fuse') {
          showBanner(`${actorName} restored Breaker Power!`);
          audioRef.current?.playPickup('fuse');
        } else if (eventKind === 'burn') {
          showBanner(`${actorName} burned Cursed Relics at Havan Kund!`);
          audioRef.current?.playPickup('ritual');
        }
      },
      onCallout: (fromName, text) => {
        pushCalloutFeed(fromName, text);
        audioRef.current?.speakCallout(text);
      },
      onError: (msg) => setLobbyError(msg),
    });
    mpClientRef.current = mp;

    return () => {
      mp.disconnect();
      audio.dispose();
    };
  }, [pushCalloutFeed, showBanner]);

  const enterPlayingFoyer = useCallback(() => {
    const s = localSim.current;
    s.px = 0;
    s.py = 0;
    s.pz = 7.2;
    s.ghostX = 0;
    s.ghostY = 0;
    s.ghostZ = -18;
    cameraYawPitch.current.yaw = 0;
    cameraYawPitch.current.pitch = -0.03;
    if (localActorRef.current) {
      localActorRef.current.root.position.set(s.px, s.py, s.pz);
      localActorRef.current.root.rotation.y = Math.PI;
    }
    const cfg = LEVEL_CONFIGS[levelIdRef.current];
    setScreen('playing');
    showBanner(`OBJECTIVE: Collect ${cfg.keysRequired} Keys${cfg.ritualsRequired > 0 ? ` + ${cfg.ritualsRequired} Relics` : ''} & Fuse!`, 4.5);
  }, [showBanner]);

  const startGameplayState = useCallback((lvl: LevelId, skipCutscene: boolean) => {
    rebuildWorldRef.current?.(lvl);
    const s = localSim.current;
    s.px = 0;
    s.py = 0;
    s.pz = 7.2;
    s.hp = 100;
    s.stamina = 100;
    s.battery = 100;
    s.flashlightOn = true;
    s.uvOn = false;
    s.downed = false;
    s.downedTimer = 25;
    s.keys = 0;
    s.ritualsBurned = 0;
    s.ritualsCarried = 0;
    s.hasFuse = false;
    s.powerRestored = false;
    s.gateUnlocked = false;
    s.holdSec = 0;
    s.ghostX = 0;
    s.ghostY = 0;
    s.ghostZ = -18;
    s.ghostState = 'patrol';
    s.cutsceneElapsed = 0;
    cameraYawPitch.current.yaw = 0;
    cameraYawPitch.current.pitch = -0.03;
    if (localActorRef.current) {
      localActorRef.current.root.position.set(s.px, s.py, s.pz);
      localActorRef.current.root.rotation.y = Math.PI;
    }
    if (skipCutscene) {
      enterPlayingFoyer();
    } else {
      setScreen('cutscene');
      audioRef.current?.playThunder();
    }
  }, [enterPlayingFoyer]);

  // Reconcile 3D Remote Squad Players in Scene (visible BOTH in Lobby & In-Game!)
  useEffect(() => {
    const scene = sceneRef.current;
    const assets = glbAssetsRef.current;
    if (!scene || !assets) return;

    const myId = mpClientRef.current?.playerId;
    const remotePlayers = (roomState?.players || []).filter((p) => p.playerId !== myId);
    const keepIds = new Set(remotePlayers.map((p) => p.playerId));

    for (const [id, entry] of remoteActorsRef.current) {
      if (!keepIds.has(id)) {
        scene.remove(entry.actor.root);
        entry.labelEl.remove();
        remoteActorsRef.current.delete(id);
      }
    }

    remotePlayers.forEach((p, idx) => {
      let existing = remoteActorsRef.current.get(p.playerId);
      if (!existing) {
        const actor = createCustomizableSurvivor(assets, p.config, false);
        const lobbySlots = [
          { x: -1.15, z: 19.25 },
          { x: 1.15, z: 19.25 },
          { x: 2.25, z: 18.85 },
        ];
        const slot = lobbySlots[idx % lobbySlots.length];
        actor.root.position.set(slot.x, 0, slot.z);
        scene.add(actor.root);
        const labelEl = document.createElement('div');
        labelEl.style.display = 'none';
        labelEl.className =
          'pointer-events-none fixed z-20 -translate-x-1/2 -translate-y-full rounded bg-slate-950/90 px-2 py-0.5 text-[11px] font-semibold text-amber-200 border border-amber-500/40 whitespace-nowrap';
        labelEl.textContent = `${p.name}${p.ready ? ' · READY' : ''}`;
        document.body.appendChild(labelEl);
        existing = {
          actor,
          targetX: slot.x,
          targetY: 0,
          targetZ: slot.z,
          targetYaw: 0,
          anim: 'idle',
          flashlightOn: true,
          uvOn: false,
          labelEl,
        };
        remoteActorsRef.current.set(p.playerId, existing);
      } else {
        existing.actor.applyConfig(p.config);
        existing.labelEl.textContent = `${p.name}${p.ready ? ' · READY' : ''}${p.downed ? ' · DOWNED' : ''}`;
      }
    });
  }, [roomState, assetsReady]);

  // Apply customization live on Local 3D Actor in Lobby
  useEffect(() => {
    saveProfile(profile);
    if (localActorRef.current) {
      localActorRef.current.applyConfig(profile.config);
    }
    if (playMode === 'online' && roomState && mpClientRef.current) {
      mpClientRef.current.updateProfile(profile.name, profile.config);
    }
  }, [profile, playMode, roomState?.roomCode]);

  // Mount Three.js 3D PBR Engine Once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x04070e);
    scene.fog = new THREE.FogExp2(0x04070e, 0.042);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.28;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      68,
      (mount.clientWidth || window.innerWidth) / Math.max(1, mount.clientHeight || window.innerHeight),
      0.1,
      140
    );
    camera.position.set(Math.sin(0.14) * 4.75, 1.56, 19.5 + Math.cos(0.14) * 4.75);
    camera.lookAt(0, 1.02, 19.2);

    // Three-point moody horror moonlight rig
    const hemi = new THREE.HemisphereLight(0x4a6399, 0x16110d, 0.52);
    scene.add(hemi);

    const moonLight = new THREE.DirectionalLight(0x9ab8ff, 1.12);
    moonLight.position.set(-22, 34, 28);
    if (!isSoftwareGl) {
      moonLight.castShadow = true;
      moonLight.shadow.mapSize.set(1024, 1024);
      moonLight.shadow.camera.left = -35;
      moonLight.shadow.camera.right = 35;
      moonLight.shadow.camera.top = 35;
      moonLight.shadow.camera.bottom = -35;
      moonLight.shadow.bias = -0.0005;
      moonLight.shadow.normalBias = 0.02;
    }
    scene.add(moonLight);

    const lobbyFillLight = new THREE.PointLight(0xffdfb0, 4.4, 14, 1.4);
    lobbyFillLight.position.set(0.4, 2.75, 23.2);
    scene.add(lobbyFillLight);

    // Post-Processing Composer (Bloom + Vignette + OutputPass on real GPUs)
    let composer: EffectComposer | null = null;
    let vignettePass: ShaderPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(
        new UnrealBloomPass(
          new THREE.Vector2(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight),
          0.42,
          0.45,
          0.82
        )
      );
      vignettePass = new ShaderPass(VignetteShader);
      vignettePass.uniforms['offset'].value = 0.95;
      vignettePass.uniforms['darkness'].value = 1.25;
      composer.addPass(vignettePass);
      composer.addPass(new OutputPass());
    }

    const rebuildWorld = (lvl: LevelId) => {
      if (worldRef.current) {
        scene.remove(worldRef.current.root);
        worldRef.current.dispose();
      }
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const built = buildKaliHaveliWorld(lvl, maxAniso, isSoftwareGl);
      scene.add(built.root);
      worldRef.current = built;
    };
    rebuildWorldRef.current = rebuildWorld;
    rebuildWorld(levelIdRef.current);

    let disposed = false;
    loadCharacterGlbAssets().then((assets) => {
      if (disposed) return;
      glbAssetsRef.current = assets;

      const localActor = createCustomizableSurvivor(assets, profileRef.current.config, false);
      localActor.root.position.set(0, 0, 19.5);
      scene.add(localActor.root);
      localActorRef.current = localActor;

      const ghost = createKamlaGhostEntity(assets);
      ghost.group.position.set(0, 0, -18);
      scene.add(ghost.group);
      ghostRef.current = ghost;

      setAssetsReady(true);
    });

    const onResize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = Math.max(1, mount.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Keyboard & Pointer controls
    const onKeyDown = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = true;
      if (screenRef.current !== 'playing') return;
      if (e.code === 'KeyF') {
        localSim.current.flashlightOn = !localSim.current.flashlightOn;
        audioRef.current?.playClick();
      } else if (e.code === 'KeyU') {
        localSim.current.uvOn = !localSim.current.uvOn;
        if (localSim.current.uvOn) localSim.current.flashlightOn = true;
        audioRef.current?.playClick(true);
      } else if (e.code === 'KeyC') {
        cameraModeRef.current = cameraModeRef.current === 'first' ? 'third' : 'first';
      } else if (e.code === 'KeyV') {
        setPttHeld(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = false;
      if (e.code === 'KeyV') setPttHeld(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let draggingLook = false;
    let lastPtrX = 0;
    let lastPtrY = 0;
    const onPointerDown = (e: PointerEvent) => {
      draggingLook = true;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      audioRef.current?.ensureStarted();
    };
    const onPointerMove = (e: PointerEvent) => {
      if (document.pointerLockElement === renderer.domElement) {
        cameraYawPitch.current.yaw -= e.movementX * 0.0024;
        cameraYawPitch.current.pitch = THREE.MathUtils.clamp(
          cameraYawPitch.current.pitch - e.movementY * 0.0022,
          -0.85,
          0.75
        );
        return;
      }
      if (!draggingLook) return;
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      if (screenRef.current === 'lobby') {
        cameraYawPitch.current.lobbyYaw += dx * 0.008;
      } else if (screenRef.current === 'playing') {
        cameraYawPitch.current.yaw -= dx * 0.0042;
        cameraYawPitch.current.pitch = THREE.MathUtils.clamp(
          cameraYawPitch.current.pitch - dy * 0.0038,
          -0.85,
          0.75
        );
      }
    };
    const onPointerUp = () => {
      draggingLook = false;
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Collide helper
    const resolveCollision = (nx: number, nz: number, curY: number): { x: number; z: number } => {
      const world = worldRef.current;
      let rx = THREE.MathUtils.clamp(nx, -19.2, 19.2);
      let rz = THREE.MathUtils.clamp(nz, -23.2, 34.0);
      if (!world) return { x: rx, z: rz };
      for (const c of world.colliders) {
        if (curY < c.maxY - 0.3 && curY + 1.6 > c.minY) {
          if (rx > c.minX && rx < c.maxX && rz > c.minZ && rz < c.maxZ) {
            const dL = Math.abs(rx - c.minX);
            const dR = Math.abs(c.maxX - rx);
            const dT = Math.abs(rz - c.minZ);
            const dB = Math.abs(c.maxZ - rz);
            const m = Math.min(dL, dR, dT, dB);
            if (m === dL) rx = c.minX;
            else if (m === dR) rx = c.maxX;
            else if (m === dT) rz = c.minZ;
            else rz = c.maxZ;
          }
        }
      }
      return { x: rx, z: rz };
    };

    const clock = new THREE.Clock();
    let frameId = 0;
    let hudSyncAccum = 0;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const sim = localSim.current;
      const world = worldRef.current;
      const localActor = localActorRef.current;
      const ghost = ghostRef.current;
      const curScreen = screenRef.current;
      const cfg = LEVEL_CONFIGS[levelIdRef.current];

      // Lightning Storm Timing
      if (elapsed > sim.nextLightningAt) {
        sim.stormFlash = 1.0;
        sim.nextLightningAt = elapsed + 10 + Math.random() * 14;
        if (curScreen === 'playing' || curScreen === 'cutscene') {
          audioRef.current?.playThunder();
        }
      }
      sim.stormFlash = Math.max(0, sim.stormFlash - dt * 3.5);
      moonLight.intensity = 1.12 + sim.stormFlash * 4.5;
      const inLobbyView = curScreen === 'name-setup' || curScreen === 'lobby' || curScreen === 'escaped' || curScreen === 'failed';
      lobbyFillLight.intensity = inLobbyView ? 4.4 : 0;

      // Update world flickering lights, pickups, rain, UV sigils, gate animation
      world?.updateEnvironment(dt, elapsed, sim.uvOn && sim.flashlightOn && sim.battery > 0, sim.gateUnlocked, sim.stormFlash);

      // Update camera first when in lobby so nameplate projection matches exact frame
      if (inLobbyView) {
        if (localActor) {
          localActor.root.visible = true;
          localActor.root.traverse((o) => {
            if ((o as THREE.Mesh).isMesh && o !== localActor.beamMesh && o !== localActor.torchOrb) {
              o.visible = true;
            }
          });
          localActor.root.position.set(0, 0, 19.6);
          localActor.root.rotation.y = 0;
          localActor.spotLight.intensity = 1.6;
          localActor.beamMesh.visible = false;
          localActor.setAnimation('idle', dt);
        }
        const orbitYaw = cameraYawPitch.current.lobbyYaw;
        _vec3A.set(Math.sin(orbitYaw) * 4.75, 1.56, 19.5 + Math.cos(orbitYaw) * 4.75);
        if (camera.position.distanceTo(_vec3A) > 4.5) camera.position.copy(_vec3A);
        else camera.position.lerp(_vec3A, 0.16);
        camera.lookAt(0, 1.02, 19.2);
        camera.updateMatrixWorld();
      }

      // Update Remote Squadmates positions & 2D screen nameplates
      const mountW = mount.clientWidth || window.innerWidth;
      const mountH = mount.clientHeight || window.innerHeight;
      let remoteIdx = 0;
      for (const [pid, entry] of remoteActorsRef.current) {
        if (curScreen === 'cutscene') {
          const ct = sim.cutsceneElapsed;
          const pz = ct >= 4.0 && ct < 7.8 ? THREE.MathUtils.lerp(22.5, 13.5, (ct - 4.0) / 3.8) : 13.5;
          const offsetX = remoteIdx % 2 === 0 ? -1.15 : 1.15;
          entry.actor.root.position.set(offsetX, 0, pz + 0.4);
          entry.actor.root.rotation.y = Math.PI;
          entry.actor.spotLight.intensity = 7;
          entry.actor.beamMesh.visible = true;
          entry.actor.setAnimation(ct >= 4.0 && ct < 7.8 ? 'walk' : 'idle', dt);
          entry.labelEl.style.display = 'none';
        } else {
          if (curScreen === 'lobby') {
            entry.actor.root.position.set(entry.targetX, 0, entry.targetZ);
          } else {
            entry.actor.root.position.x = THREE.MathUtils.lerp(entry.actor.root.position.x, entry.targetX, 0.2);
            entry.actor.root.position.y = THREE.MathUtils.lerp(entry.actor.root.position.y, entry.targetY, 0.2);
            entry.actor.root.position.z = THREE.MathUtils.lerp(entry.actor.root.position.z, entry.targetZ, 0.2);
          }
          entry.actor.root.rotation.y = curScreen === 'lobby' ? 0 : entry.targetYaw;
          entry.actor.spotLight.intensity = curScreen === 'lobby' ? 1.5 : entry.flashlightOn ? 9 : 0;
          entry.actor.beamMesh.visible = curScreen !== 'lobby' && entry.flashlightOn;
          entry.actor.setAnimation(curScreen === 'lobby' ? 'idle' : entry.anim, dt);

          if (curScreen === 'lobby' || curScreen === 'playing') {
            _vec3A.copy(entry.actor.root.position).setY(entry.actor.root.position.y + 1.98);
            _vec3A.project(camera);
            if (_vec3A.z < 1 && Math.abs(_vec3A.x) < 0.86 && Math.abs(_vec3A.y) < 0.86) {
              entry.labelEl.style.display = 'block';
              entry.labelEl.style.left = `${((_vec3A.x + 1) / 2) * mountW}px`;
              entry.labelEl.style.top = `${((-_vec3A.y + 1) / 2) * mountH}px`;
            } else {
              entry.labelEl.style.display = 'none';
            }
          } else {
            entry.labelEl.style.display = 'none';
          }
        }
        remoteIdx += 1;
        void pid;
      }

      // SCREEN MODES (cutscene & playing)
      if (inLobbyView) {
        // already updated above before nameplate projection
      } else if (curScreen === 'cutscene') {
        sim.cutsceneElapsed += dt;
        const ct = sim.cutsceneElapsed;
        if (localActor) {
          localActor.root.visible = true;
          localActor.root.traverse((o) => {
            if ((o as THREE.Mesh).isMesh && o !== localActor.beamMesh && o !== localActor.torchOrb) {
              o.visible = true;
            }
          });
          localActor.spotLight.intensity = 9;
          localActor.beamMesh.visible = true;
        }
        if (ct < 4.0) {
          // Shot 1: Stormy sweep over courtyard towards looming Kali Haveli portico & domes
          const p = ct / 4.0;
          camera.position.set(THREE.MathUtils.lerp(-10, 3.5, p), THREE.MathUtils.lerp(8.5, 2.9, p), THREE.MathUtils.lerp(33, 23, p));
          camera.lookAt(0, 3.0, 9.5);
          setCutsceneSpeaker('NARRATOR · RAAT 12:04 AM');
          setCutsceneLine('Hamari gadi Kali Haveli ke bahar band ho gayi... is purani haveli mein shayad koi madad mil jaye.');
        } else if (ct < 7.8) {
          // Shot 2: Squad walks together up courtyard toward glowing haveli portico
          const p = (ct - 4.0) / 3.8;
          const pz = THREE.MathUtils.lerp(22.5, 13.5, p);
          if (localActor) {
            localActor.root.position.set(0, 0, pz);
            localActor.root.rotation.y = Math.PI;
            localActor.setAnimation('walk', dt);
          }
          camera.position.set(2.8, 1.85, pz - 2.6);
          camera.lookAt(0, 1.35, pz + 0.5);
          setCutsceneSpeaker(profileRef.current.name.toUpperCase());
          setCutsceneLine('Andar se havan aur ghungroo ki awaaz aa rahi hai... sab apni flashlight ON rakho!');
        } else if (ct < 11.2) {
          // Shot 3: Iron gate slams shut behind, Kamla silhouette appears on upper balcony!
          if (ct < 7.95) {
            audioRef.current?.playGateSlam();
            audioRef.current?.playScareScream();
          }
          if (ghost) {
            ghost.group.position.set(0, 4.05, -13.0);
            ghost.group.rotation.y = 0;
            ghost.update(dt, 'hunt');
          }
          camera.position.set(0, 2.2, 6.5);
          camera.lookAt(0, 4.8, -13.0);
          setCutsceneSpeaker('KAMLA DEVI (CURSED SPIRIT)');
          setCutsceneLine('Lohe ka gate lock ho gaya! Keys, Fuse aur Ritual relics dhoondho — warna yahi qaid rahoge!');
        } else {
          // Cutscene Complete -> Enter Gameplay inside the candlelit Grand Foyer
          sim.px = 0;
          sim.py = 0;
          sim.pz = 7.2;
          sim.ghostX = 0;
          sim.ghostY = 0;
          sim.ghostZ = -18;
          cameraYawPitch.current.yaw = 0;
          cameraYawPitch.current.pitch = -0.03;
          if (localActor) {
            localActor.root.position.set(0, 0, 7.2);
            localActor.root.rotation.y = Math.PI;
          }
          if (playModeRef.current === 'online' && roomRef.current?.hostId === mpClientRef.current?.playerId) {
            mpClientRef.current?.setPhase('playing');
          }
          setScreen('playing');
          showBanner(`OBJECTIVE: Collect ${cfg.keysRequired} Keys${cfg.ritualsRequired > 0 ? ` + ${cfg.ritualsRequired} Relics` : ''} & Fuse!`, 4.5);
        }
      } else if (curScreen === 'playing') {
        // 1. Sample microphone loudness for sound detection
        const micLvl = micActiveRef.current ? audioRef.current?.sampleMicLevel() || 0 : 0;
        const canSpeak =
          micActiveRef.current &&
          (voiceModeRef.current === 'mic-team' ||
            voiceModeRef.current === 'mic-proximity' ||
            (voiceModeRef.current === 'push-to-talk' && pttRef.current));
        const noiseFromMic = canSpeak ? micLvl : 0;

        // 2. Player Movement
        let moveF = 0;
        let moveR = 0;
        const kp = keysPressed.current;
        if (kp['KeyW'] || kp['ArrowUp']) moveF += 1;
        if (kp['KeyS'] || kp['ArrowDown']) moveF -= 1;
        if (kp['KeyD'] || kp['ArrowRight']) moveR += 1;
        if (kp['KeyA'] || kp['ArrowLeft']) moveR -= 1;
        moveF -= touchMove.current.y;
        moveR += touchMove.current.x;

        const wantsSprint =
          (kp['ShiftLeft'] || kp['ShiftRight'] || touchMove.current.sprint) &&
          sim.stamina > 4 &&
          !sim.downed;
        const moveMag = Math.min(1, Math.hypot(moveF, moveR));
        if (wantsSprint && moveMag > 0.15) {
          sim.stamina = Math.max(0, sim.stamina - dt * 22);
        } else {
          sim.stamina = Math.min(100, sim.stamina + dt * 14);
        }

        const speed = sim.downed ? 1.1 : wantsSprint ? 6.6 : 3.9;
        const yaw = cameraYawPitch.current.yaw;
        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);
        const rightX = Math.cos(yaw);
        const rightZ = -Math.sin(yaw);

        if (moveMag > 0.05) {
          const dirX = (fwdX * moveF + rightX * moveR) / Math.max(1, moveMag);
          const dirZ = (fwdZ * moveF + rightZ * moveR) / Math.max(1, moveMag);
          const next = resolveCollision(sim.px + dirX * speed * dt, sim.pz + dirZ * speed * dt, sim.py);
          sim.px = next.x;
          sim.pz = next.z;
          audioRef.current?.tickFootsteps(speed * moveMag, wantsSprint);
        }

        if (world) {
          sim.py = THREE.MathUtils.lerp(sim.py, world.getFloorY(sim.px, sim.pz, sim.py), 0.3);
        }

        // 3. Flashlight Battery & Flicker when Ghost is close
        if (sim.flashlightOn && sim.battery > 0) {
          const drain = cfg.batteryDrainPerSec * (sim.uvOn ? 1.65 : 1.0);
          sim.battery = Math.max(0, sim.battery - drain * dt);
        }
        const ghostDist = Math.hypot(sim.ghostX - sim.px, sim.ghostZ - sim.pz);
        const flicker =
          ghostDist < 12 && Math.sin(elapsed * 32) > 0.45 ? 0.25 : 1.0;
        const effectiveBeam = sim.flashlightOn && sim.battery > 0;

        if (localActor) {
          localActor.root.position.set(sim.px, sim.py, sim.pz);
          localActor.root.rotation.y = yaw + Math.PI;
          const isFP = cameraModeRef.current === 'first';
          localActor.root.traverse((o) => {
            if ((o as THREE.Mesh).isMesh && o !== localActor.beamMesh && o !== localActor.torchOrb) {
              o.visible = !isFP;
            }
          });
          localActor.spotLight.intensity = effectiveBeam ? (sim.uvOn ? 14 : 11) * flicker : 0;
          localActor.spotLight.color.setHex(sim.uvOn ? 0xa855f7 : 0xfff3d6);
          localActor.beamMesh.visible = effectiveBeam;
          (localActor.beamMesh.material as THREE.MeshBasicMaterial).color.setHex(sim.uvOn ? 0xa855f7 : 0xfff3d6);
          localActor.setAnimation(
            sim.downed ? 'downed' : moveMag < 0.1 ? 'idle' : wantsSprint ? 'run' : 'walk',
            dt
          );
        }

        // Camera placement (First-Person vs Wall-Clamped Third-Person Over-Shoulder)
        if (cameraModeRef.current === 'first') {
          const bob = moveMag > 0.1 && !sim.downed ? Math.sin(elapsed * (wantsSprint ? 13 : 8)) * 0.045 : 0;
          const eyeH = sim.downed ? 0.65 : 1.62 + bob;
          camera.position.set(sim.px, sim.py + eyeH, sim.pz);
          const cp = Math.cos(cameraYawPitch.current.pitch);
          _vec3B.set(
            sim.px - Math.sin(yaw) * cp * 6,
            sim.py + eyeH + Math.sin(cameraYawPitch.current.pitch) * 6,
            sim.pz - Math.cos(yaw) * cp * 6
          );
          camera.lookAt(_vec3B);
        } else {
          const camDist = 3.2;
          let targetCamX = sim.px + Math.sin(yaw) * camDist + Math.cos(yaw) * 0.55;
          let targetCamZ = sim.pz + Math.cos(yaw) * camDist - Math.sin(yaw) * 0.55;
          // Raymarch safety clamp so camera stays inside walls & outside solid pillars
          if (world) {
            for (let s = 1; s <= 6; s++) {
              const t = s / 6;
              const testX = THREE.MathUtils.lerp(sim.px, targetCamX, t);
              const testZ = THREE.MathUtils.lerp(sim.pz, targetCamZ, t);
              const blocked = world.colliders.some(
                (c) => sim.py + 1.4 < c.maxY && sim.py + 1.9 > c.minY && testX > c.minX && testX < c.maxX && testZ > c.minZ && testZ < c.maxZ
              );
              if (blocked) {
                const prevT = Math.max(0.22, (s - 1) / 6);
                targetCamX = THREE.MathUtils.lerp(sim.px, targetCamX, prevT);
                targetCamZ = THREE.MathUtils.lerp(sim.pz, targetCamZ, prevT);
                break;
              }
            }
          }
          _vec3A.set(targetCamX, sim.py + 1.85 - cameraYawPitch.current.pitch * 0.9, targetCamZ);
          camera.position.lerp(_vec3A, 0.24);
          camera.lookAt(sim.px - Math.sin(yaw) * 3, sim.py + 1.45, sim.pz - Math.cos(yaw) * 3);
        }
        const targetFov = wantsSprint && moveMag > 0.1 ? 74 : 68;
        if (Math.abs(camera.fov - targetFov) > 0.2) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 0.12);
          camera.updateProjectionMatrix();
        }

        // 4. Interactables & Hold-to-Escape Gate Logic
        let nearestPrompt = '';
        let nearestItem: WorldInteractable | null = null;
        let nearestDist = 2.6;
        if (world && !sim.downed) {
          for (const item of world.interactables) {
            if (item.collected) continue;
            const d = Math.hypot(item.x - sim.px, item.z - sim.pz) + Math.abs(item.y - (sim.py + 0.8)) * 0.5;
            if (d < nearestDist) {
              nearestDist = d;
              nearestItem = item;
            }
          }
        }

        // Check downed teammate for revive
        let downedFriend: NetworkPlayerState | null = null;
        if (playModeRef.current === 'online' && roomRef.current) {
          for (const p of roomRef.current.players) {
            if (p.playerId !== mpClientRef.current?.playerId && p.downed) {
              if (Math.hypot(p.x - sim.px, p.z - sim.pz) < 2.8) {
                downedFriend = p;
                break;
              }
            }
          }
        }

        const wantInteract = Boolean(kp['KeyE'] || touchInteractHold.current);

        if (downedFriend) {
          nearestPrompt = `Hold [E] Revive ${downedFriend.name}`;
          if (wantInteract) {
            sim.holdSec += dt;
            if (sim.holdSec >= 1.5) {
              sim.holdSec = 0;
              mpClientRef.current?.reviveTeammate(downedFriend.playerId);
              showBanner(`Revived ${downedFriend.name}!`);
            }
          } else {
            sim.holdSec = 0;
          }
        } else if (nearestItem) {
          if (nearestItem.kind === 'gate') {
            const keysOk = sim.keys >= cfg.keysRequired;
            const ritualsOk = sim.ritualsBurned >= cfg.ritualsRequired;
            const powerOk = !cfg.requiresFuse || sim.powerRestored;
            if (keysOk && ritualsOk && powerOk) {
              nearestPrompt = `HOLD [E] Unlock Gate (${sim.holdSec.toFixed(1)}s / ${cfg.requiresHoldEscapeSec}s)`;
              if (wantInteract) {
                sim.holdSec += dt;
                // Holding the escape lever alerts Kamla!
                if (sim.ghostState !== 'hunt') {
                  sim.ghostState = 'hunt';
                  audioRef.current?.playScareScream();
                }
                if (sim.holdSec >= cfg.requiresHoldEscapeSec) {
                  sim.holdSec = 0;
                  sim.gateUnlocked = true;
                  audioRef.current?.playGateSlam();
                  if (playModeRef.current === 'online') {
                    mpClientRef.current?.unlockGate();
                  } else {
                    setHudState((prev) => ({
                      ...prev,
                      outcomeReason: `You completed ${cfg.title} and escaped Kali Haveli alive!`,
                    }));
                    setScreen('escaped');
                  }
                }
              } else {
                sim.holdSec = Math.max(0, sim.holdSec - dt * 1.5);
              }
            } else {
              const missing: string[] = [];
              if (!keysOk) missing.push(`${cfg.keysRequired - sim.keys} Keys`);
              if (!ritualsOk) missing.push(`${cfg.ritualsRequired - sim.ritualsBurned} Relics Burned`);
              if (!powerOk) missing.push('Breaker Power');
              nearestPrompt = `Gate Sealed — Need: ${missing.join(', ')}`;
              sim.holdSec = 0;
            }
          } else if (nearestItem.kind === 'breaker') {
            if (sim.powerRestored) {
              nearestPrompt = 'Breaker Power Active';
            } else if (sim.hasFuse) {
              nearestPrompt = 'Press [E] Insert Fuse into Breaker';
              if (wantInteract) {
                sim.powerRestored = true;
                sim.hasFuse = false;
                audioRef.current?.playPickup('fuse');
                showBanner('Breaker Power Restored!');
                if (playModeRef.current === 'online') mpClientRef.current?.collectItem('fuse-cellar', 'fuse');
                touchInteractHold.current = false;
                kp['KeyE'] = false;
              }
            } else {
              nearestPrompt = 'Breaker Box — Find Fuse in North-East Study';
            }
          } else if (nearestItem.kind === 'altar') {
            if (sim.ritualsCarried > 0) {
              nearestPrompt = `Press [E] Burn ${sim.ritualsCarried} Cursed Relic(s) in Havan Kund`;
              if (wantInteract) {
                sim.ritualsBurned += sim.ritualsCarried;
                sim.ritualsCarried = 0;
                sim.stunTimer = 4.0;
                audioRef.current?.playPickup('ritual');
                showBanner(`Burned Relic! (${sim.ritualsBurned}/${cfg.ritualsRequired}) Kamla staggered!`);
                if (playModeRef.current === 'online') mpClientRef.current?.burnRitual();
                touchInteractHold.current = false;
                kp['KeyE'] = false;
              }
            } else {
              nearestPrompt = `Havan Kund Altar (${sim.ritualsBurned}/${cfg.ritualsRequired} Burned)`;
            }
          } else {
            nearestPrompt = `Press [E] Take ${nearestItem.label}`;
            if (wantInteract) {
              nearestItem.collected = true;
              nearestItem.mesh.visible = false;
              if (nearestItem.kind === 'key') {
                sim.keys += 1;
                audioRef.current?.playPickup('key');
                showBanner(`Key Collected (${sim.keys}/${cfg.keysRequired})`);
              } else if (nearestItem.kind === 'ritual') {
                sim.ritualsCarried += 1;
                audioRef.current?.playPickup('ritual');
                showBanner('Picked up Cursed Kalash! Burn it at the North Havan Kund.');
              } else if (nearestItem.kind === 'fuse') {
                sim.hasFuse = true;
                audioRef.current?.playPickup('fuse');
                showBanner('Picked up High-Voltage Fuse! Bring to East Wing Breaker Box.');
              } else if (nearestItem.kind === 'battery') {
                sim.battery = Math.min(100, sim.battery + 48);
                audioRef.current?.playPickup('battery');
                showBanner('Flashlight Battery Recharged!');
              } else if (nearestItem.kind === 'medkit') {
                sim.hp = Math.min(100, sim.hp + 45);
                audioRef.current?.playPickup('medkit');
                showBanner('Used Sacred Gangajal (+45 HP)');
              }
              if (playModeRef.current === 'online' && (nearestItem.kind === 'key' || nearestItem.kind === 'ritual')) {
                mpClientRef.current?.collectItem(nearestItem.id, nearestItem.kind);
              }
              touchInteractHold.current = false;
              kp['KeyE'] = false;
            }
          }
        } else {
          sim.holdSec = 0;
        }

        // 5. Kamla Devi AI (Host-authoritative in Online, local in Offline)
        const isAiAuthority =
          playModeRef.current === 'offline' ||
          !roomRef.current ||
          roomRef.current.hostId === mpClientRef.current?.playerId;

        if (isAiAuthority && world) {
          if (sim.stunTimer > 0) {
            sim.stunTimer -= dt;
            sim.ghostState = 'stunned';
          } else {
            // Find closest live target among local + remote squadmates
            let targetX = sim.px;
            let targetY = sim.py;
            let targetZ = sim.pz;
            let bestDist = sim.downed ? 999 : ghostDist;

            if (playModeRef.current === 'online' && roomRef.current) {
              for (const rp of roomRef.current.players) {
                if (rp.playerId !== mpClientRef.current?.playerId && rp.alive && !rp.downed) {
                  const d = Math.hypot(rp.x - sim.ghostX, rp.z - sim.ghostZ);
                  if (d < bestDist) {
                    bestDist = d;
                    targetX = rp.x;
                    targetY = rp.y;
                    targetZ = rp.z;
                  }
                }
              }
            }

            const hearDist = (wantsSprint && moveMag > 0.2 ? 14 : 0) + noiseFromMic * 22 * cfg.ghostHearingMult;
            const sightDist = effectiveBeam ? cfg.ghostVisionRange : cfg.ghostVisionRange * 0.55;
            const enragedByProgress = sim.ritualsBurned >= Math.max(1, cfg.ritualsRequired - 1) || sim.keys >= cfg.keysRequired;

            if (bestDist < sightDist || bestDist < hearDist || (enragedByProgress && bestDist < 24)) {
              if (sim.ghostState !== 'hunt') audioRef.current?.playScareScream();
              sim.ghostState = 'hunt';
            } else if (sim.ghostState === 'hunt' && bestDist > sightDist + 8) {
              sim.ghostState = 'patrol';
            }

            const moveTarget =
              sim.ghostState === 'hunt'
                ? _vec3A.set(targetX, targetY, targetZ)
                : world.ghostWaypoints[sim.ghostWpIdx % world.ghostWaypoints.length];

            const dx = moveTarget.x - sim.ghostX;
            const dz = moveTarget.z - sim.ghostZ;
            const dLen = Math.hypot(dx, dz);
            if (dLen < 1.2 && sim.ghostState !== 'hunt') {
              sim.ghostWpIdx = (sim.ghostWpIdx + 1) % world.ghostWaypoints.length;
            } else if (dLen > 0.1) {
              const gSpeed =
                sim.ghostState === 'hunt'
                  ? enragedByProgress
                    ? cfg.ghostRageSpeed
                    : cfg.ghostSpeed * 1.25
                  : cfg.ghostSpeed * 0.72;
              sim.ghostX += (dx / dLen) * gSpeed * dt;
              sim.ghostZ += (dz / dLen) * gSpeed * dt;
              sim.ghostY = THREE.MathUtils.lerp(sim.ghostY, moveTarget.y, 0.08);
              sim.ghostYaw = Math.atan2(dx, dz);
            }
          }

          if (playModeRef.current === 'online' && elapsed - sim.lastGhostSync > 0.12) {
            sim.lastGhostSync = elapsed;
            mpClientRef.current?.syncGhost(sim.ghostX, sim.ghostY, sim.ghostZ, sim.ghostYaw, sim.ghostState);
          }
        }

        // Ghost Hit / Damage Check
        if (ghost) {
          ghost.group.position.set(sim.ghostX, sim.ghostY, sim.ghostZ);
          ghost.group.rotation.y = sim.ghostYaw;
          ghost.update(dt, sim.ghostState);
        }

        sim.attackCooldown = Math.max(0, sim.attackCooldown - dt);
        if (ghostDist < 1.65 && Math.abs(sim.ghostY - sim.py) < 1.8 && sim.ghostState !== 'stunned' && !sim.downed && sim.attackCooldown <= 0) {
          sim.attackCooldown = 1.65;
          sim.hp = Math.max(0, sim.hp - 36);
          audioRef.current?.playScareScream();
          showBanner('KAMLA STRUCK YOU! Keep moving!', 2.2);
          if (sim.hp <= 0) {
            const hasLivingTeammate =
              playModeRef.current === 'online' &&
              roomRef.current?.players.some((p) => p.playerId !== mpClientRef.current?.playerId && p.alive && !p.downed);
            if (hasLivingTeammate) {
              sim.downed = true;
              sim.downedTimer = 25;
              showBanner('DOWNED! Shout to your squadmate to revive you!', 5);
            } else {
              if (playModeRef.current === 'online') {
                mpClientRef.current?.sendMove({
                  x: sim.px,
                  y: sim.py,
                  z: sim.pz,
                  yaw,
                  anim: 'downed',
                  flashlightOn: false,
                  uvOn: false,
                  hp: 0,
                  alive: false,
                  downed: false,
                  speaking: false,
                });
                mpClientRef.current?.setPhase('failed', 'Kamla Devi caught you in the dark halls of Kali Haveli.');
              } else {
                setHudState((prev) => ({
                  ...prev,
                  outcomeReason: 'Kamla Devi caught you inside Kali Haveli before you could unlock the gate.',
                }));
                setScreen('failed');
              }
            }
          }
        }

        if (sim.downed) {
          sim.downedTimer -= dt;
          if (sim.downedTimer <= 0) {
            sim.downed = false;
            mpClientRef.current?.sendMove({
              x: sim.px,
              y: sim.py,
              z: sim.pz,
              yaw,
              anim: 'downed',
              flashlightOn: false,
              uvOn: false,
              hp: 0,
              alive: false,
              downed: false,
              speaking: false,
            });
          }
        }

        // Spatial Heartbeat & Vignette Red Terror
        audioRef.current?.tickHeartbeat(ghostDist);
        if (vignettePass) {
          const danger = Math.max(0, 1 - ghostDist / 14);
          vignettePass.uniforms['darkness'].value = 1.15 + danger * 1.15;
        }

        // Multiplayer Transform Sync (~15Hz)
        if (playModeRef.current === 'online' && elapsed - sim.lastNetSync > 0.065) {
          sim.lastNetSync = elapsed;
          mpClientRef.current?.sendMove({
            x: sim.px,
            y: sim.py,
            z: sim.pz,
            yaw: yaw + Math.PI,
            anim: sim.downed ? 'downed' : moveMag < 0.1 ? 'idle' : wantsSprint ? 'run' : 'walk',
            flashlightOn: effectiveBeam,
            uvOn: sim.uvOn,
            hp: sim.hp,
            alive: sim.hp > 0 || sim.downed,
            downed: sim.downed,
            speaking: noiseFromMic > 0.15,
          });
          if (roomRef.current) {
            mpClientRef.current?.updateProximityVolumes(
              { x: sim.px, z: sim.pz },
              roomRef.current.players,
              voiceModeRef.current === 'mic-proximity',
              voiceModeRef.current === 'muted' || audioMutedRef.current
            );
          }
        }

        if (sim.bannerTimer > 0) sim.bannerTimer -= dt;

        // Throttled HUD state sync (~10Hz)
        hudSyncAccum += dt;
        if (hudSyncAccum > 0.1) {
          hudSyncAccum = 0;
          setMicLevel(noiseFromMic);
          setHudState((prev) => ({
            ...prev,
            hp: Math.round(sim.hp),
            stamina: Math.round(sim.stamina),
            battery: Math.round(sim.battery),
            flashlightOn: effectiveBeam,
            uvOn: sim.uvOn,
            cameraView: cameraModeRef.current,
            keys: sim.keys,
            keysNeeded: cfg.keysRequired,
            ritualsBurned: sim.ritualsBurned,
            ritualsCarried: sim.ritualsCarried,
            ritualsNeeded: cfg.ritualsRequired,
            hasFuse: sim.hasFuse,
            powerRestored: sim.powerRestored,
            gateUnlocked: sim.gateUnlocked,
            ghostDist: Math.round(ghostDist),
            ghostState: sim.ghostState,
            promptLabel: nearestPrompt,
            holdProgress: cfg.requiresHoldEscapeSec > 0 ? Math.min(1, sim.holdSec / cfg.requiresHoldEscapeSec) : 0,
            banner: sim.bannerTimer > 0 ? sim.bannerText : '',
            downed: sim.downed,
          }));
        }
      }

      if (composer && !isSoftwareGl) composer.render();
      else renderer.render(scene, camera);

      if (isSoftwareGl) frameId = window.setTimeout(tick, 140);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      for (const entry of remoteActorsRef.current.values()) entry.labelEl.remove();
      remoteActorsRef.current.clear();
      worldRef.current?.dispose();
      composer?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [showBanner]);

  // Actions
  const handleSaveName = () => {
    const clean = nameInput.trim() || 'Hunter';
    const next: PlayerProfile = {
      ...profile,
      name: clean,
      friendId: profile.friendId || generateFriendId(),
    };
    setProfile(next);
    saveProfile(next);
    setScreen('lobby');
    audioRef.current?.ensureStarted();
  };

  const handleToggleMic = async () => {
    audioRef.current?.ensureStarted();
    if (micActive) {
      audioRef.current?.disableMicrophone();
      mpClientRef.current?.attachMicStream(null);
      setMicActive(false);
    } else {
      const stream = await audioRef.current?.enableMicrophone();
      if (stream) {
        mpClientRef.current?.attachMicStream(stream);
        setMicActive(true);
        setLobbyError(null);
      } else {
        setLobbyError('Microphone unavailable in this browser — Quick Voice Comms remain active.');
      }
    }
  };

  const handleCreateRoom = async () => {
    setLobbyError(null);
    setPlayMode('online');
    try {
      await mpClientRef.current?.createRoom(profile.name, profile.friendId, profile.config, levelId);
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Failed to create multiplayer lobby.');
    }
  };

  const handleJoinRoom = async () => {
    const target = friendCodeInput.trim().toUpperCase();
    if (!target) {
      setLobbyError('Enter your friend’s Room Code or Friend ID first.');
      return;
    }
    setLobbyError(null);
    setPlayMode('online');
    try {
      await mpClientRef.current?.joinRoom(target, profile.name, profile.friendId, profile.config);
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Failed to join friend lobby.');
    }
  };

  const handleStartMission = (skipCutscene = false) => {
    audioRef.current?.ensureStarted();
    audioRef.current?.playClick(true);
    if (playMode === 'online') {
      if (!roomState) {
        void handleCreateRoom();
        return;
      }
      if (roomState.hostId === mpClientRef.current?.playerId) {
        mpClientRef.current?.startMatch(skipCutscene);
      } else {
        const me = roomState.players.find((p) => p.playerId === mpClientRef.current?.playerId);
        mpClientRef.current?.updateProfile(profile.name, profile.config, !me?.ready);
      }
    } else {
      startGameplayState(levelId, skipCutscene);
    }
  };

  const handleCopyFriendId = () => {
    const text = roomState ? `${roomState.roomCode} (${profile.friendId})` : profile.friendId;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 1800);
  };

  const levelCfg = LEVEL_CONFIGS[levelId];
  const isHost = !roomState || roomState.hostId === mpClientRef.current?.playerId;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#050811] text-slate-100 select-none">
      {/* Dedicated WebGL 3D Canvas Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 z-0" />

      {/* SCREEN 1: PUBG-STYLE CALLSIGN / NAME ENTRY */}
      {screen === 'name-setup' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-amber-500/35 bg-[#0c111d] p-6 shadow-2xl">
            <p className="text-xs font-medium tracking-wider text-amber-400">
              Kali Haveli · Survival Co-Op 3D
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-white">
              Create Your Survivor Profile
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Apna gamer tag set karein, character customize karein, aur doston ke saath Friend ID se Kali Haveli escape karein.
            </p>
            <label className="mt-5 block text-xs font-medium text-slate-400">
              Survivor Name / Callsign
            </label>
            <input
              type="text"
              maxLength={20}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="e.g. MeerGaming"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-base font-semibold text-white focus:border-amber-500 focus:outline-none"
            />
            <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
              <span>Assigned Friend ID</span>
              <span className="font-mono font-semibold text-amber-300">{profile.friendId}</span>
            </div>
            <button
              type="button"
              onClick={handleSaveName}
              className="mt-6 w-full rounded-lg bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              Enter 3D Squad Lobby
            </button>
          </div>
        </div>
      )}

      {/* SCREEN 2: PUBG-STYLE 3D SQUAD LOBBY (OPEN CENTER VIEWPORT!) */}
      {screen === 'lobby' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 md:p-6">
          {/* Top Lobby Header */}
          <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0b101b]/92 px-4 py-3">
            <div className="flex items-center gap-4">
              <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
                KALI HAVELI: DEAD SILENCE
              </span>
              <span className="hidden sm:inline text-xs text-slate-400">
                {assetsReady ? '3D Rigged Models Ready' : 'Loading 3D Rigged Models...'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleCopyFriendId}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-amber-300 hover:border-amber-500/60"
              >
                <span className="font-mono">
                  {roomState ? `ROOM ${roomState.roomCode}` : `ID ${profile.friendId}`}
                </span>
                {copiedId ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setNameInput(profile.name);
                  setScreen('name-setup');
                }}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                {profile.name}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !audioMuted;
                  setAudioMuted(next);
                  audioRef.current?.setMuted(next);
                }}
                aria-label="Toggle sound"
                className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-200 hover:bg-slate-800"
              >
                {audioMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <a
                href="/studio"
                className="hidden md:inline-block text-xs text-slate-400 hover:text-white underline-offset-4 hover:underline"
              >
                Studio
              </a>
            </div>
          </header>

          {/* Left & Right Flanking Drawers (Center 3D Character Orbit View stays 100% unobstructed!) */}
          <div className="flex flex-1 flex-col md:flex-row items-stretch md:items-center justify-between gap-4 my-3 overflow-y-auto md:overflow-visible">
            {/* LEFT PANEL: Mode, Friend ID Multiplayer & Hard Level Select */}
            <aside className="pointer-events-auto w-full md:w-80 rounded-xl border border-slate-800 bg-[#0b101b]/92 p-4 space-y-4">
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-900 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setPlayMode('offline');
                    if (roomState) mpClientRef.current?.leaveRoom();
                  }}
                  className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                    playMode === 'offline' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Offline Solo
                </button>
                <button
                  type="button"
                  onClick={() => setPlayMode('online')}
                  className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                    playMode === 'online' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Online Co-Op
                </button>
              </div>

              {playMode === 'online' && (
                <div className="space-y-2.5 border-t border-slate-800 pt-3">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                      <Users className="h-3.5 w-3.5 text-amber-400" />
                      Squad Connect (Friend ID)
                    </span>
                    <span className="font-mono text-amber-300">
                      {roomState ? `${roomState.players.length}/4 In Lobby` : 'Not Connected'}
                    </span>
                  </div>

                  {!roomState ? (
                    <>
                      <button
                        type="button"
                        onClick={handleCreateRoom}
                        className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-500 transition-colors"
                      >
                        Create Co-Op Squad Lobby
                      </button>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={friendCodeInput}
                          onChange={(e) => setFriendCodeInput(e.target.value)}
                          placeholder="Friend ID or Room Code"
                          className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleJoinRoom}
                          className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
                        >
                          Join
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-2">
                      <div className="space-y-1">
                        {roomState.players.map((p) => (
                          <div
                            key={p.playerId}
                            className="flex items-center justify-between rounded-lg bg-slate-900/90 px-2.5 py-1.5 text-xs"
                          >
                            <span className="font-medium text-white truncate">
                              {p.name} {p.isHost ? '(Host)' : ''}
                            </span>
                            <span className={p.ready ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
                              {p.ready ? 'Ready' : 'Customizing'}
                            </span>
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => mpClientRef.current?.leaveRoom()}
                        className="w-full rounded-lg border border-slate-700 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        Leave Squad Lobby
                      </button>
                    </div>
                  )}
                  {lobbyError && <p className="text-xs text-rose-400">{lobbyError}</p>}
                </div>
              )}

              {/* Level / Escape Difficulty Selector */}
              <div className="space-y-2 border-t border-slate-800 pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">Chapter & Escape Difficulty</span>
                  <span className="text-amber-400">Level {levelId}</span>
                </div>
                <div className="space-y-1.5">
                  {([1, 2, 3] as LevelId[]).map((lid) => {
                    const c = LEVEL_CONFIGS[lid];
                    const active = levelId === lid;
                    return (
                      <button
                        key={lid}
                        type="button"
                        disabled={!isHost}
                        onClick={() => {
                          setLevelId(lid);
                          rebuildWorldRef.current?.(lid);
                          if (playMode === 'online' && roomState) mpClientRef.current?.setLevel(lid);
                        }}
                        className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                          active
                            ? 'border-amber-500 bg-amber-500/15 text-white'
                            : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span>{c.title}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">{c.difficultyLabel}</div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] leading-relaxed text-slate-400">{levelCfg.description}</p>
              </div>
            </aside>

            {/* Center Hint */}
            <div className="hidden lg:flex flex-col items-center justify-end pb-4 text-center">
              <p className="rounded-lg bg-black/55 px-3 py-1 text-xs text-slate-300 border border-slate-800">
                Drag horizontally to inspect your 3D Character · Real PBR Haveli Courtyard
              </p>
            </div>

            {/* RIGHT PANEL: PUBG-Style Character Customization & Voice Options */}
            <aside className="pointer-events-auto w-full md:w-80 rounded-xl border border-slate-800 bg-[#0b101b]/92 p-4 space-y-4">
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-900 p-1">
                <button
                  type="button"
                  onClick={() => setRightTab('customize')}
                  className={`rounded-md py-2 text-xs font-semibold ${
                    rightTab === 'customize' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Character Gear
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('voice')}
                  className={`rounded-md py-2 text-xs font-semibold ${
                    rightTab === 'voice' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Voice Options
                </button>
              </div>

              {rightTab === 'customize' ? (
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-1.5">3D Character Model</div>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'soldier', label: 'Tactical Hunter' },
                          { id: 'xbot', label: 'Shadow Operative' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setProfile((p) => ({ ...p, config: { ...p.config, baseModel: m.id } }))}
                          className={`rounded-lg border py-2 text-xs font-semibold ${
                            profile.config.baseModel === m.id
                              ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                              : 'border-slate-800 bg-slate-900 text-slate-300'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-1.5">Outfit Theme</div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {SUIT_THEMES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          title={s.label}
                          onClick={() => setProfile((p) => ({ ...p, config: { ...p.config, suitTheme: s.id } }))}
                          className={`h-8 rounded-md border-2 transition-transform ${
                            profile.config.suitTheme === s.id ? 'border-amber-400 scale-105' : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: s.color }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-1.5">Headgear / Mask</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {HEADGEAR_OPTIONS.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => setProfile((p) => ({ ...p, config: { ...p.config, headgear: h.id } }))}
                          className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium truncate ${
                            profile.config.headgear === h.id
                              ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                              : 'border-slate-800 bg-slate-900 text-slate-300'
                          }`}
                        >
                          {h.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-1.5">Flashlight Beam</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {TORCH_SKINS.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setProfile((p) => ({ ...p, config: { ...p.config, torchSkin: t.id } }))}
                          className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium truncate ${
                            profile.config.torchSkin === t.id
                              ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                              : 'border-slate-800 bg-slate-900 text-slate-300'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-medium text-slate-400 mb-1.5">Multiplayer Voice Channel</div>
                    <div className="space-y-1.5">
                      {(
                        [
                          { id: 'mic-proximity', label: '3D Proximity Voice (Distance Echo)' },
                          { id: 'mic-team', label: 'Squad Radio Voice (Full Map)' },
                          { id: 'push-to-talk', label: 'Push-to-Talk [V Key / Hold]' },
                          { id: 'quick-comms', label: 'Quick Hindi Voice Comms Only' },
                          { id: 'muted', label: 'Voice Muted' },
                        ] as const
                      ).map((vm) => (
                        <button
                          key={vm.id}
                          type="button"
                          onClick={() => setVoiceMode(vm.id)}
                          className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-medium ${
                            voiceMode === vm.id
                              ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                              : 'border-slate-800 bg-slate-900 text-slate-300'
                          }`}
                        >
                          {vm.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleMic}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-bold ${
                      micActive ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-200 border border-slate-700'
                    }`}
                  >
                    {micActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                    <span>{micActive ? 'Microphone Active (Ghost Can Hear Noise)' : 'Enable Live Microphone'}</span>
                  </button>
                </div>
              )}
            </aside>
          </div>

          {/* Bottom Start Bar */}
          <footer className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0b101b]/95 px-5 py-3">
            <div className="text-xs text-slate-300">
              <span className="font-semibold text-white">{levelCfg.title}</span>
              <span className="mx-2 text-slate-600">·</span>
              <span>
                {playMode === 'online'
                  ? roomState
                    ? `Squad Room ${roomState.roomCode} (${roomState.players.length} Players)`
                    : 'Click Create Co-Op Squad Lobby or Start to create one'
                  : 'Offline Solo Story Survival'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleStartMission(true)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Quick Skip Intro
              </button>
              <button
                type="button"
                onClick={() => handleStartMission(false)}
                className="rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
              >
                {playMode === 'online' && roomState && !isHost
                  ? 'Toggle Ready'
                  : 'Start Story Mission'}
              </button>
            </div>
          </footer>
        </div>
      )}

      {/* SCREEN 3: CINEMATIC 3D STORY CUTSCENE OVERLAY */}
      {screen === 'cutscene' && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between">
          <div className="pointer-events-auto flex items-center justify-between bg-black/85 px-6 py-4 border-b border-amber-500/25">
            <div>
              <div className="text-xs font-semibold text-amber-400">{levelCfg.title}</div>
              <div className="text-xs text-slate-400">{cutsceneSpeaker}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (playMode === 'online' && isHost) mpClientRef.current?.setPhase('playing');
                enterPlayingFoyer();
              }}
              className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Skip Cutscene
            </button>
          </div>
          <div className="bg-black/88 px-6 py-6 border-t border-amber-500/25 text-center">
            <p className="mx-auto max-w-3xl text-base md:text-lg font-semibold text-white">{cutsceneLine}</p>
          </div>
        </div>
      )}

      {/* SCREEN 4: IN-GAME SURVIVAL HUD + DUAL-HAND CONTROLS */}
      {screen === 'playing' && (
        <div className="pointer-events-none absolute inset-0 z-20">
          {/* Top-Left Objectives & Vitals */}
          <div className="pointer-events-auto absolute top-3 left-3 w-[min(276px,calc(100vw-24px))] rounded-xl border border-slate-800 bg-[#0b101b]/90 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-400">{levelCfg.title}</span>
              <button
                type="button"
                onClick={() => setScreen('lobby')}
                className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300 hover:text-white"
              >
                Lobby
              </button>
            </div>

            {/* HP / Battery / Stamina */}
            <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums">
              <div>
                <div className="text-slate-400">HP {hudState.hp}%</div>
                <div className="mt-1 h-1.5 rounded bg-slate-800 overflow-hidden">
                  <div className="h-full bg-rose-500" style={{ width: `${hudState.hp}%` }} />
                </div>
              </div>
              <div>
                <div className="text-slate-400">Battery {hudState.battery}%</div>
                <div className="mt-1 h-1.5 rounded bg-slate-800 overflow-hidden">
                  <div className="h-full bg-amber-400" style={{ width: `${hudState.battery}%` }} />
                </div>
              </div>
              <div>
                <div className="text-slate-400">Stamina {hudState.stamina}%</div>
                <div className="mt-1 h-1.5 rounded bg-slate-800 overflow-hidden">
                  <div className="h-full bg-sky-400" style={{ width: `${hudState.stamina}%` }} />
                </div>
              </div>
            </div>

            {/* Escape Checklist */}
            <div className="border-t border-slate-800 pt-2 space-y-1 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <KeyRound className="h-3.5 w-3.5 text-amber-400" /> Haveli Keys
                </span>
                <span className={hudState.keys >= hudState.keysNeeded ? 'text-emerald-400 font-bold' : 'text-white'}>
                  {hudState.keys}/{hudState.keysNeeded}
                </span>
              </div>
              {hudState.ritualsNeeded > 0 && (
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-300">
                    <Flame className="h-3.5 w-3.5 text-purple-400" /> Havan Relics Burned
                  </span>
                  <span
                    className={
                      hudState.ritualsBurned >= hudState.ritualsNeeded ? 'text-emerald-400 font-bold' : 'text-white'
                    }
                  >
                    {hudState.ritualsBurned}/{hudState.ritualsNeeded}
                    {hudState.ritualsCarried > 0 ? ` (+${hudState.ritualsCarried})` : ''}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <Zap className="h-3.5 w-3.5 text-cyan-400" /> Breaker Power
                </span>
                <span className={hudState.powerRestored ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                  {hudState.powerRestored ? 'Online' : hudState.hasFuse ? 'Fuse Ready' : 'Need Fuse'}
                </span>
              </div>
            </div>
          </div>

          {/* Top-Right EMF / Ghost Proximity + Voice Status */}
          <div className="pointer-events-auto absolute top-3 right-3 rounded-xl border border-slate-800 bg-[#0b101b]/90 px-3.5 py-2.5 text-right space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold tabular-nums">
              <ShieldAlert
                className={`h-4 w-4 ${hudState.ghostDist < 12 ? 'text-rose-500' : 'text-amber-400'}`}
              />
              <span className={hudState.ghostDist < 12 ? 'text-rose-400' : 'text-slate-200'}>
                {hudState.ghostState === 'hunt'
                  ? `KAMLA HUNTING · ${hudState.ghostDist}m`
                  : `EMF Signal · ${hudState.ghostDist}m`}
              </span>
            </div>
            <div className="flex items-center justify-end gap-2 text-[11px] text-slate-400">
              <span>{voiceMode === 'muted' ? 'Voice Muted' : `Voice: ${voiceMode}`}</span>
              {micActive && (
                <div className="h-1.5 w-14 rounded bg-slate-800 overflow-hidden">
                  <div className="h-full bg-emerald-400" style={{ width: `${Math.round(micLevel * 100)}%` }} />
                </div>
              )}
            </div>
          </div>

          {/* Center-Top Dynamic Story Banner */}
          {hudState.banner && (
            <div className="absolute top-16 left-1/2 -translate-x-1/2 rounded-lg border border-amber-500/40 bg-black/88 px-4 py-2 text-center text-xs font-bold text-amber-200">
              {hudState.banner}
            </div>
          )}

          {/* Squad Callout Subtitles */}
          {hudState.calloutFeed.length > 0 && (
            <div className="absolute top-36 right-3 space-y-1 text-right">
              {hudState.calloutFeed.map((c) => (
                <div
                  key={c.id}
                  className="rounded-md bg-black/80 border border-slate-800 px-2.5 py-1 text-[11px] text-slate-200"
                >
                  <span className="font-bold text-amber-400">{c.from}:</span> {c.text}
                </div>
              ))}
            </div>
          )}

          {/* Center Crosshair + Contextual Interact Prompt */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-3">
            <div className="h-1.5 w-1.5 rounded-full bg-white/80" />
            {hudState.promptLabel && (
              <div className="rounded-lg border border-amber-500/60 bg-black/88 px-3.5 py-1.5 text-xs font-bold text-amber-200 whitespace-nowrap">
                {hudState.promptLabel}
              </div>
            )}
            {hudState.holdProgress > 0 && (
              <div className="h-2 w-40 rounded-full bg-slate-900 border border-slate-700 overflow-hidden">
                <div className="h-full bg-emerald-400" style={{ width: `${hudState.holdProgress * 100}%` }} />
              </div>
            )}
          </div>

          {/* Quick Hindi Voice Comms Drawer */}
          {showCommsDrawer && (
            <div className="pointer-events-auto absolute bottom-36 right-3 w-64 rounded-xl border border-slate-700 bg-[#0b101b]/95 p-2.5 space-y-1.5">
              <div className="text-[11px] font-bold text-amber-400 px-1">Quick Hindi Squad Voice Comms</div>
              {VOICE_CALLOUTS.map((vc) => (
                <button
                  key={vc.id}
                  type="button"
                  onClick={() => {
                    audioRef.current?.speakCallout(vc.spokenText);
                    pushCalloutFeed(profile.name, vc.spokenText);
                    if (playMode === 'online') mpClientRef.current?.sendCallout(vc.id, vc.spokenText);
                    setShowCommsDrawer(false);
                  }}
                  className="w-full rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 px-3 py-1.5 text-left text-xs font-medium text-white"
                >
                  {vc.label}
                </button>
              ))}
            </div>
          )}

          {/* Left Virtual Joystick (Touch Move) */}
          <div
            className="pointer-events-auto absolute bottom-4 left-4 h-28 w-28 rounded-full border-2 border-white/25 bg-black/45 flex items-center justify-center touch-none"
            onTouchStart={(e) => {
              const t = e.touches[0];
              const rect = e.currentTarget.getBoundingClientRect();
              const cx = rect.left + rect.width / 2;
              const cy = rect.top + rect.height / 2;
              const dx = THREE.MathUtils.clamp((t.clientX - cx) / 42, -1, 1);
              const dy = THREE.MathUtils.clamp((t.clientY - cy) / 42, -1, 1);
              touchMove.current = { x: dx, y: dy, sprint: Math.hypot(dx, dy) > 0.86 };
            }}
            onTouchMove={(e) => {
              const t = e.touches[0];
              const rect = e.currentTarget.getBoundingClientRect();
              const cx = rect.left + rect.width / 2;
              const cy = rect.top + rect.height / 2;
              const dx = THREE.MathUtils.clamp((t.clientX - cx) / 42, -1, 1);
              const dy = THREE.MathUtils.clamp((t.clientY - cy) / 42, -1, 1);
              touchMove.current = { x: dx, y: dy, sprint: Math.hypot(dx, dy) > 0.86 };
            }}
            onTouchEnd={() => {
              touchMove.current = { x: 0, y: 0, sprint: false };
            }}
          >
            <div className="h-11 w-11 rounded-full bg-amber-500/85 border-2 border-amber-200 pointer-events-none" />
          </div>

          {/* Right Thumb Action Cluster */}
          <div className="pointer-events-auto absolute bottom-4 right-4 flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  cameraModeRef.current = cameraModeRef.current === 'first' ? 'third' : 'first';
                }}
                className="min-h-[44px] rounded-lg border border-slate-700 bg-slate-900/90 px-3 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5"
              >
                <Eye className="h-4 w-4" />
                <span>{hudState.cameraView === 'first' ? '1st Person' : '3rd Person'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCommsDrawer((v) => !v)}
                className="min-h-[44px] rounded-lg border border-slate-700 bg-slate-900/90 px-3 text-xs font-bold text-amber-300 inline-flex items-center gap-1.5"
              >
                <Radio className="h-4 w-4" />
                <span>Voice Comms</span>
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  localSim.current.flashlightOn = !localSim.current.flashlightOn;
                  audioRef.current?.playClick();
                }}
                className={`min-h-[44px] rounded-lg px-3.5 text-xs font-bold inline-flex items-center gap-1.5 ${
                  hudState.flashlightOn ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 border border-slate-700'
                }`}
              >
                <Flashlight className="h-4 w-4" />
                <span>Torch [F]</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  localSim.current.uvOn = !localSim.current.uvOn;
                  if (localSim.current.uvOn) localSim.current.flashlightOn = true;
                  audioRef.current?.playClick(true);
                }}
                className={`min-h-[44px] rounded-lg px-3.5 text-xs font-bold inline-flex items-center gap-1.5 ${
                  hudState.uvOn ? 'bg-purple-500 text-white' : 'bg-slate-900 text-slate-300 border border-slate-700'
                }`}
              >
                <Sparkles className="h-4 w-4" />
                <span>UV [U]</span>
              </button>
              <button
                type="button"
                onPointerDown={() => {
                  touchInteractHold.current = true;
                }}
                onPointerUp={() => {
                  touchInteractHold.current = false;
                }}
                onPointerLeave={() => {
                  touchInteractHold.current = false;
                }}
                className="min-h-[44px] rounded-lg bg-emerald-500 px-4 text-xs font-bold text-slate-950"
              >
                Use / Hold [E]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SCREEN 5: VICTORY OR POSSESSION ENDING */}
      {(screen === 'escaped' || screen === 'failed') && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/82 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0c111d] p-6 text-center space-y-4">
            <div
              className={`text-xs font-bold tracking-wider ${
                screen === 'escaped' ? 'text-emerald-400' : 'text-rose-500'
              }`}
            >
              {screen === 'escaped' ? 'HAVELI ESCAPED' : 'CLAIMED BY KALI HAVELI'}
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              {screen === 'escaped' ? 'You Survived the Night' : 'Kamla Got You'}
            </h2>
            <p className="text-sm text-slate-300">{hudState.outcomeReason}</p>
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-900 p-3 text-xs tabular-nums">
              <div>
                <div className="text-slate-400">Keys</div>
                <div className="font-bold text-amber-400">
                  {hudState.keys}/{hudState.keysNeeded}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Relics</div>
                <div className="font-bold text-purple-400">
                  {hudState.ritualsBurned}/{hudState.ritualsNeeded}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Power</div>
                <div className="font-bold text-cyan-400">{hudState.powerRestored ? 'Restored' : 'Off'}</div>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => startGameplayState(levelId, true)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retry Chapter</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (playMode === 'online' && isHost) mpClientRef.current?.setPhase('lobby');
                  setScreen('lobby');
                }}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Squad Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
