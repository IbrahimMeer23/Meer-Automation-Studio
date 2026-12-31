export type StudioTab = 'faceless' | 'colab' | 'autodub' | 'reaction' | 'downloads';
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
  musicMood: string;
  musicDescription: string;
  accentHex: string;
}

export interface OutlineIdea {
  number: number;
  headline: string;
  narrationHook: string;
  visualScene: string;
  memeCutNote: string;
  searchKeywords: string[];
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
  mode: 'faceless' | 'autodub' | 'reaction' | 'colabstory';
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

export async function triggerBlobDownload(
  url: string,
  filename: string,
  onProgress?: (percent: number) => void
): Promise<void> {
  const headRes = await fetch(url, { method: 'HEAD' });
  if (!headRes.ok) throw new Error('File unavailable for download.');
  const totalBytes = Number(headRes.headers.get('content-length') || '0');
  const mimeType = headRes.headers.get('content-type') || 'video/mp4';

  let blob: Blob;
  if (totalBytes > 16 * 1024 * 1024) {
    const chunkSize = 8 * 1024 * 1024;
    const chunks: Blob[] = [];
    for (let start = 0; start < totalBytes; start += chunkSize) {
      const end = Math.min(totalBytes - 1, start + chunkSize - 1);
      const partRes = await fetch(url, {
        headers: { Range: `bytes=${start}-${end}` },
      });
      if (!partRes.ok) throw new Error(`Chunk download failed (${partRes.status}).`);
      chunks.push(await partRes.blob());
      onProgress?.(Math.min(100, Math.round(((end + 1) / totalBytes) * 100)));
    }
    blob = new Blob(chunks, { type: mimeType });
  } else {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Download failed.');
    blob = await res.blob();
    onProgress?.(100);
  }

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 6000);
}
