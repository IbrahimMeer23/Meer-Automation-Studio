import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';

export interface YouTubeSeoPack {
  titles: string[];
  description: string;
  tags: string;
  hashtags: string[];
  pinnedComment?: string;
}

export interface ProjectCheckpoint {
  jobId: string;
  topic: string;
  categoryName: string;
  format: '9:16' | '16:9';
  targetDurationLabel: string;
  routeEndpoint: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress: number;
  stage: string;
  completedSteps: string[];
  nextStep: string;
  beatCount: number;
  completedBeats: number[];
  workDir: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  downloadName?: string;
  durationSec?: number;
  seoPack?: YouTubeSeoPack;
  error?: string;
  updatedAt: string;
}

export interface StudioCheckpointState {
  version: number;
  channelName: string;
  channelHandle: string;
  resumeCommand: string;
  lockedRules: string[];
  activeProject: ProjectCheckpoint | null;
  history: ProjectCheckpoint[];
  updatedAt: string;
}

const CHECKPOINT_PATH = path.resolve(process.cwd(), 'outputs', '.studio-checkpoint.json');

const DEFAULT_LOCKED_RULES: string[] = [
  `Channel name strictly "${MR_MEER_LOCKED_SPEC.channelName}" (${MR_MEER_LOCKED_SPEC.channelHandle})`,
  `Voiceover: Heavy baritone "${MR_MEER_LOCKED_SPEC.voiceName}" documentary narrator in Pakistani Roman Urdu with crystal-clear vocal presence`,
  'Dual sidechain audio mix: BOTH music and Foley SFX duck cleanly under voiceover so SFX never mask or cut the voice',
  'Always communicate in Roman Urdu and NEVER print voiceover script in chat',
  'Always start with a scroll-stopping hook + real Foley SFX + real HD stock video cuts',
  'NO top timeline/progress bar & NO dark shade box behind captions',
  'Always ask a topic-matched question at the end of the video to boost comments + spoken Mr Meer Official Subscribe CTA',
  'Bake 1080x1920 High-CTR Portrait Thumbnail in last 0.125s + standalone portrait JPG',
  'Always deliver YouTube SEO Pack (Titles, Description, Tags, Hashtags) with every video',
];

let writeQueue: Promise<void> = Promise.resolve();

export async function readStudioCheckpoint(): Promise<StudioCheckpointState> {
  try {
    if (fsSync.existsSync(CHECKPOINT_PATH)) {
      const raw = await fs.readFile(CHECKPOINT_PATH, 'utf8');
      const parsed = JSON.parse(raw) as StudioCheckpointState;
      if (parsed && typeof parsed === 'object') {
        return {
          ...parsed,
          channelName: MR_MEER_LOCKED_SPEC.channelName,
          channelHandle: MR_MEER_LOCKED_SPEC.channelHandle,
          resumeCommand: MR_MEER_LOCKED_SPEC.checkpointResumePhrase,
          lockedRules: DEFAULT_LOCKED_RULES,
        };
      }
    }
  } catch {
    // fallback fresh checkpoint
  }
  return {
    version: 1,
    channelName: MR_MEER_LOCKED_SPEC.channelName,
    channelHandle: MR_MEER_LOCKED_SPEC.channelHandle,
    resumeCommand: MR_MEER_LOCKED_SPEC.checkpointResumePhrase,
    lockedRules: DEFAULT_LOCKED_RULES,
    activeProject: null,
    history: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function saveProjectCheckpoint(project: ProjectCheckpoint): Promise<void> {
  writeQueue = writeQueue.then(async () => {
    const current = await readStudioCheckpoint();
    const filteredHistory = (current.history || []).filter((h) => h.jobId !== project.jobId);
    const updatedHistory = [project, ...filteredHistory].slice(0, 15);
    const nextState: StudioCheckpointState = {
      version: 1,
      channelName: MR_MEER_LOCKED_SPEC.channelName,
      channelHandle: MR_MEER_LOCKED_SPEC.channelHandle,
      resumeCommand: MR_MEER_LOCKED_SPEC.checkpointResumePhrase,
      lockedRules: DEFAULT_LOCKED_RULES,
      activeProject: project,
      history: updatedHistory,
      updatedAt: new Date().toISOString(),
    };
    await fs.mkdir(path.dirname(CHECKPOINT_PATH), { recursive: true });
    const tmp = `${CHECKPOINT_PATH}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(nextState, null, 2), 'utf8');
    await fs.rename(tmp, CHECKPOINT_PATH);
  }).catch(() => {});
  await writeQueue;
}
