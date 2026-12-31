export type CharacterBaseModel = 'soldier' | 'xbot';
export type SuitThemeId = 'midnight' | 'crimson' | 'olive' | 'hazmat' | 'ivory';
export type HeadgearId = 'none' | 'nvg' | 'skull' | 'rudraksha' | 'helmet';
export type TorchSkinId = 'tactical' | 'uv-occult' | 'brass-lantern' | 'blood-moon';
export type LobbyEmoteId = 'idle' | 'ready' | 'look' | 'salute';
export type VoiceMode = 'mic-proximity' | 'mic-team' | 'push-to-talk' | 'quick-comms' | 'muted';

export interface CharacterConfig {
  baseModel: CharacterBaseModel;
  suitTheme: SuitThemeId;
  headgear: HeadgearId;
  torchSkin: TorchSkinId;
  emote: LobbyEmoteId;
}

export interface PlayerProfile {
  name: string;
  friendId: string;
  config: CharacterConfig;
}

export type LevelId = 1 | 2 | 3;

export interface LevelConfig {
  id: LevelId;
  title: string;
  subtitle: string;
  difficultyLabel: string;
  keysRequired: number;
  ritualsRequired: number;
  requiresFuse: boolean;
  requiresHoldEscapeSec: number;
  ghostSpeed: number;
  ghostRageSpeed: number;
  ghostVisionRange: number;
  ghostHearingMult: number;
  batteryDrainPerSec: number;
  description: string;
  storyBrief: string;
}

export const LEVEL_CONFIGS: Record<LevelId, LevelConfig> = {
  1: {
    id: 1,
    title: 'Chapter 1: The Cursed Foyer',
    subtitle: 'Kali Haveli Ground Floor & Wing',
    difficultyLabel: 'Medium · Multi-Key Lockdown',
    keysRequired: 3,
    ritualsRequired: 0,
    requiresFuse: true,
    requiresHoldEscapeSec: 2.5,
    ghostSpeed: 3.15,
    ghostRageSpeed: 4.45,
    ghostVisionRange: 14,
    ghostHearingMult: 0.9,
    batteryDrainPerSec: 0.45,
    description:
      'Find 3 Brass Keys hidden across the locked parlour, library, and dining hall, insert the Basement Fuse into the Breaker Box, then unlock the main iron courtyard gate.',
    storyBrief:
      'Raat 12:04 AM — Tumhari gadi Kali Haveli ke bahar band pad gayi. Jaise hi tum madad ke liye andar aaye, lohe ka darwaza apne aap lock ho gaya. Kamla ki aatma har roshni ka peecha karti hai.',
  },
  2: {
    id: 2,
    title: 'Chapter 2: Tantrik Rituals',
    subtitle: 'Ground Floor, Upper Balcony & Cellar',
    difficultyLabel: 'Hard · UV Sigil Hunt & Havan',
    keysRequired: 3,
    ritualsRequired: 5,
    requiresFuse: true,
    requiresHoldEscapeSec: 4.0,
    ghostSpeed: 3.75,
    ghostRageSpeed: 5.35,
    ghostVisionRange: 17,
    ghostHearingMult: 1.25,
    batteryDrainPerSec: 0.65,
    description:
      'Use UV mode (U) to reveal occult runes, collect 5 Cursed Dolls & Kalash across both floors and cellar, burn them at the Havan Kund Altar, restore power, and unlock the sealed gate.',
    storyBrief:
      '1984 mein isi haveli mein ek tantrik anusthan adhoora reh gaya tha. Jab tak 5 shraapit murtiyan Havan Kund mein bhasm nahi hotin, haveli ka darwaza tumhe bahar nahi jaane dega.',
  },
  3: {
    id: 3,
    title: 'Chapter 3: Blood Moon Nightmare',
    subtitle: 'Full Haveli · Sound-Sensitive Stalker',
    difficultyLabel: 'Brutal · Voice & Sprint Detection',
    keysRequired: 4,
    ritualsRequired: 7,
    requiresFuse: true,
    requiresHoldEscapeSec: 5.5,
    ghostSpeed: 4.3,
    ghostRageSpeed: 6.15,
    ghostVisionRange: 21,
    ghostHearingMult: 1.75,
    batteryDrainPerSec: 0.9,
    description:
      'Kamla hunts by mic volume, sprinting footsteps, and active beams. Collect 4 Keys + 7 Relics + Fuse, burn all relics during Blood Moon rage, and hold the Escape Lever for 5.5s.',
    storyBrief:
      'Khooni chaand nikal chuka hai. Ab har cheekh, har daudta kadam aur har battery ki roshni Kamla ko seedha tumhare paas bulayegi. Ek galti, aur hamesha ke liye qaid.',
  },
};

export const SUIT_THEMES: { id: SuitThemeId; label: string; color: string; accent: string }[] = [
  { id: 'midnight', label: 'Midnight Ops', color: '#1b2434', accent: '#38bdf8' },
  { id: 'crimson', label: 'Tantrik Crimson', color: '#5b141a', accent: '#f59e0b' },
  { id: 'olive', label: 'Olive Commando', color: '#2b3a28', accent: '#a3e635' },
  { id: 'hazmat', label: 'Biohazard Amber', color: '#8a5a08', accent: '#fde047' },
  { id: 'ivory', label: 'Ivory Exorcist', color: '#b4afa4', accent: '#ef4444' },
];

export const HEADGEAR_OPTIONS: { id: HeadgearId; label: string }[] = [
  { id: 'none', label: 'Bare Head' },
  { id: 'nvg', label: 'Night-Vision Goggles' },
  { id: 'skull', label: 'Occult Skull Mask' },
  { id: 'rudraksha', label: 'Rudraksha & Tilak' },
  { id: 'helmet', label: 'Tactical Visor Helmet' },
];

export const TORCH_SKINS: { id: TorchSkinId; label: string; color: string }[] = [
  { id: 'tactical', label: 'Tactical Warm LED', color: '#fff3d6' },
  { id: 'uv-occult', label: 'UV Violet Spec', color: '#c4b5fd' },
  { id: 'brass-lantern', label: 'Antique Brass Beam', color: '#fbbf24' },
  { id: 'blood-moon', label: 'Crimson Recon', color: '#fca5a5' },
];

export interface QuickVoiceCallout {
  id: string;
  label: string;
  spokenText: string;
}

export const VOICE_CALLOUTS: QuickVoiceCallout[] = [
  { id: 'ghost-near', label: 'Bhoot peeche hai!', spokenText: 'Bhoot peeche hai, bhaago!' },
  { id: 'key-found', label: 'Chabi mil gayi!', spokenText: 'Mujhe ek chabi mil gayi hai!' },
  { id: 'lights-off', label: 'Flashlight band karo!', spokenText: 'Sab apni flashlight band karo, chhup jao!' },
  { id: 'altar-meet', label: 'Havan Kund par aao!', spokenText: 'Sab Havan Kund altar par milo!' },
  { id: 'need-revive', label: 'Mujhe bachao!', spokenText: 'Help! Kamla ne mujhe pakad liya, revive karo!' },
  { id: 'gate-open', label: 'Gate khul gaya!', spokenText: 'Main gate khul gaya hai, jaldi bahar bhaago!' },
];

export interface NetworkPlayerState {
  playerId: string;
  name: string;
  friendId: string;
  config: CharacterConfig;
  ready: boolean;
  isHost: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  anim: 'idle' | 'walk' | 'run' | 'crouch' | 'downed';
  flashlightOn: boolean;
  uvOn: boolean;
  hp: number;
  alive: boolean;
  downed: boolean;
  speaking: boolean;
}

export interface RoomSharedWorld {
  keysCollected: number;
  ritualsBurned: number;
  ritualsCarriedBy: Record<string, number>;
  powerRestored: boolean;
  gateUnlocked: boolean;
  collectedIds: string[];
  ghostX: number;
  ghostY: number;
  ghostZ: number;
  ghostYaw: number;
  ghostState: 'patrol' | 'investigate' | 'hunt' | 'stunned';
}

export interface RoomSnapshot {
  roomCode: string;
  levelId: LevelId;
  phase: 'lobby' | 'cutscene' | 'playing' | 'escaped' | 'failed';
  hostId: string;
  players: NetworkPlayerState[];
  world: RoomSharedWorld;
  outcomeReason?: string;
}
