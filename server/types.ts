export type ProductionMode = 'faceless' | 'autodub' | 'reaction' | 'colabstory';

export type VideoFormat = '16:9' | '9:16';

export interface ColabStoryScene {
  index: number;
  headline: string;
  romanUrduNarration: string;
  aiVideoPrompt: string;
}

export interface ColabStoryPlan {
  videoTitle: string;
  thumbnailHeadline: string;
  introHook: string;
  scenes: ColabStoryScene[];
  outroCta: string;
}

export interface CategoryConfig {
  id: number;
  slug: string;
  name: string;
  shortLabel: string;
  voiceName: 'Puck' | 'Zephyr' | 'Charon' | 'Fenrir' | 'Kore';
  voiceStyle: string;
  transitionPrefix: string;
  musicMood: 'pulse' | 'piano' | 'strings' | 'cosmic' | 'uplifting' | 'horror';
  musicDescription: string;
  accentHex: string;
}

export const CATEGORIES: CategoryConfig[] = [
  {
    id: 1,
    slug: 'facts',
    name: 'Facts & Mysteries',
    shortLabel: 'Facts & Mysteries (Default)',
    voiceName: 'Puck',
    voiceStyle:
      'Energetic, curious, punchy young Pakistani male YouTube narrator speaking crisp natural Roman Urdu with excitement and surprise peaks',
    transitionPrefix: 'FACT NUMBER',
    musicMood: 'pulse',
    musicDescription: 'Curious deep documentary pulse',
    accentHex: '#F59E0B',
  },
  {
    id: 2,
    slug: 'stories',
    name: 'Real-Life Stories / True Kahani',
    shortLabel: 'Real-Life Stories / True Kahani',
    voiceName: 'Zephyr',
    voiceStyle:
      'Warm, soulful, emotional Pakistani storyteller speaking natural heartfelt Roman Urdu with dramatic pauses',
    transitionPrefix: 'CHAPTER',
    musicMood: 'piano',
    musicDescription: 'Warm emotional piano & ambient pad',
    accentHex: '#EC4899',
  },
  {
    id: 3,
    slug: 'history',
    name: 'History & Documentary',
    shortLabel: 'History & Documentary',
    voiceName: 'Charon',
    voiceStyle:
      'Deep, authoritative, serious cinematic documentary narrator speaking steady Roman Urdu with gravitas and weight',
    transitionPrefix: 'CHAPTER',
    musicMood: 'strings',
    musicDescription: 'Cinematic dramatic strings & slow tension',
    accentHex: '#D97706',
  },
  {
    id: 4,
    slug: 'science',
    name: 'Science, Space & Tech',
    shortLabel: 'Science, Space & Tech',
    voiceName: 'Puck',
    voiceStyle:
      'Smart, awe-inspired, futuristic wonder-filled narrator speaking crisp clear Roman Urdu',
    transitionPrefix: 'PART',
    musicMood: 'cosmic',
    musicDescription: 'Wide cosmic synth & modern tech arpeggio',
    accentHex: '#38BDF8',
  },
  {
    id: 5,
    slug: 'motivation',
    name: 'Motivational / Biography',
    shortLabel: 'Motivational / Biography',
    voiceName: 'Fenrir',
    voiceStyle:
      'Bold, commanding, inspiring Pakistani speaker with rising power and conviction in natural Roman Urdu',
    transitionPrefix: 'PART',
    musicMood: 'uplifting',
    musicDescription: 'Inspiring uplifting piano & rising momentum',
    accentHex: '#10B981',
  },
  {
    id: 6,
    slug: 'horror',
    name: 'Horror / Unsolved Secrets',
    shortLabel: 'Horror / Unsolved Secrets',
    voiceName: 'Charon',
    voiceStyle:
      'Slow, dark, eerie, suspenseful late-night storyteller speaking natural Roman Urdu with chilling pauses',
    transitionPrefix: 'SECRET #',
    musicMood: 'horror',
    musicDescription: 'Dark eerie suspense drone',
    accentHex: '#DC2626',
  },
  {
    id: 7,
    slug: 'custom',
    name: 'Custom Category',
    shortLabel: 'Custom Category (user-defined)',
    voiceName: 'Puck',
    voiceStyle:
      'Engaging, natural Pakistani YouTube creator speaking crisp Roman Urdu adapted to the custom niche',
    transitionPrefix: 'PART',
    musicMood: 'pulse',
    musicDescription: 'Adaptive modern documentary underscore',
    accentHex: '#EF4444',
  },
];

export interface OutlineIdea {
  number: number;
  headline: string;
  narrationHook: string;
  visualScene: string;
  memeCutNote: string;
  searchKeywords: string[];
}

export interface ProducedSegment {
  index: number;
  headline: string;
  narration: string;
  visualQueries: string[];
  memeLabel?: string;
}

export interface FacelessScriptPlan {
  videoTitle: string;
  thumbnailHeadline: string;
  introHook: string;
  introVisualQueries: string[];
  segments: ProducedSegment[];
  outroCta: string;
}

export interface DubSegment {
  startSec: number;
  endSec: number;
  originalText: string;
  romanUrduText: string;
}

export interface ReactionCommentCard {
  author: string;
  handle: string;
  likes: string;
  commentText: string;
  hostReaction: string;
}

export interface ReactionResearchResult {
  topicTitle: string;
  storySummary: string;
  keyCharacters: string[];
  publicDebates: string[];
  audienceComments: ReactionCommentCard[];
  sources: { title: string; uri: string }[];
}

export interface ReactionBeat {
  triggerTimeSec: number;
  effect: 'zoom' | 'flip' | 'shake' | 'normal';
  reactionText: string;
  predictionOrQuestion: string;
}

export interface ReactionPlan {
  videoTitle: string;
  thumbnailHeadline: string;
  spoilerFreeIntro: string;
  beats: ReactionBeat[];
  commentCards: ReactionCommentCard[];
  outroCta: string;
}

export interface ProbeResult {
  durationSec: number;
  width: number;
  height: number;
  videoCodec: string;
  audioCodec: string;
  fileSizeBytes: number;
}

export interface ProductionJob {
  id: string;
  mode: ProductionMode;
  title: string;
  categoryName: string;
  format: VideoFormat;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress: number;
  stage: string;
  logs: string[];
  createdAt: string;
  completedAt?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  downloadName?: string;
  driveVideoUrl?: string;
  driveVideoDownloadUrl?: string;
  driveThumbUrl?: string;
  mirrorPageUrl?: string;
  mirrorHostName?: string;
  probe?: ProbeResult;
  error?: string;
  research?: ReactionResearchResult;
}
