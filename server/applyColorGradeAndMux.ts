import fs from 'node:fs/promises';
import path from 'node:path';
import { probeMedia, runCmd } from './media.ts';
import { MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';

const OUT_DIR = path.resolve(process.cwd(), 'outputs');
const WORK_DIR = path.resolve(process.cwd(), '.work', 'strange_fates_mux');
const COVER_PATH = path.join(OUT_DIR, 'strange-fates-cover-thumb.jpg');
const AUDIO_WAV = path.join(OUT_DIR, 'strange-fates-ai-voiceover-sfx.wav');
const FINAL_MP4 = path.join(OUT_DIR, 'strange-fates-final-graded.mp4');

async function main(): Promise<void> {
  const inputPath = process.argv[2];
  if (!inputPath) throw new Error('Usage: npx tsx server/applyColorGradeAndMux.ts <input.mp4>');
  const absIn = path.resolve(inputPath);
  await fs.access(absIn);
  await fs.mkdir(WORK_DIR, { recursive: true });

  const inProbe = await probeMedia(absIn);
  const fps = 30;
  const targetDurSec = inProbe.durationSec;
  const totalOutSec = targetDurSec + 0.1;

  // 1) 0.1s (3 frames @ 30fps) cover thumbnail start frame
  const coverCut = path.join(WORK_DIR, 'cover_01s.mp4');
  await runCmd('ffmpeg', [
    '-y',
    '-threads',
    '1',
    '-loop',
    '1',
    '-framerate',
    String(fps),
    '-t',
    '0.1',
    '-i',
    COVER_PATH,
    '-vf',
    'scale=1080:1920,setsar=1,format=yuv420p',
    '-frames:v',
    '3',
    '-r',
    String(fps),
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '18',
    '-video_track_timescale',
    '30000',
    ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
    coverCut,
  ]);

  // 2) Cinematic color grading on the source video (punchy contrast, richer saturation, subtle filmic warm/cool split, crisp sharpen, soft vignette)
  const gradedCut = path.join(WORK_DIR, 'main_graded.mp4');
  const gradeFilter =
    'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,' +
    'eq=contrast=1.10:brightness=-0.02:saturation=1.18,' +
    'colorbalance=rs=0.04:gs=-0.01:bs=-0.03:rh=0.05:gh=0.01:bh=-0.04,' +
    'unsharp=5:5:0.45:5:5:0.0,' +
    'vignette=angle=PI/5,' +
    'setsar=1,format=yuv420p';

  await runCmd('ffmpeg', [
    '-y',
    '-threads',
    '1',
    '-i',
    absIn,
    '-vf',
    gradeFilter,
    '-r',
    String(fps),
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '19',
    '-video_track_timescale',
    '30000',
    ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
    gradedCut,
  ]);

  // 3) Concat 0.1s cover intro + color-graded main video
  const concatList = path.join(WORK_DIR, 'concat.txt');
  await fs.writeFile(concatList, `file '${coverCut}'\nfile '${gradedCut}'\n`);
  const silentVideo = path.join(WORK_DIR, 'silent_full.mp4');
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-f', 'concat', '-safe', '0', '-i', concatList, '-c', 'copy', silentVideo]);

  // 4) Shift AI voiceover + SFX by +100ms to match 0.1s cover intro & mux with attached_pic=1 (explicit -t, NEVER -shortest)
  const shiftedAudio = path.join(WORK_DIR, 'audio_plus100ms.wav');
  await runCmd('ffmpeg', [
    '-y',
    '-threads',
    '1',
    '-i',
    AUDIO_WAV,
    '-af',
    'adelay=100|100,loudnorm=I=-14:TP=-1.0:LRA=7',
    '-ar',
    '44100',
    '-ac',
    '2',
    '-c:a',
    'pcm_s16le',
    shiftedAudio,
  ]);

  await runCmd('ffmpeg', [
    '-y',
    '-threads',
    '1',
    '-i',
    silentVideo,
    '-i',
    shiftedAudio,
    '-i',
    COVER_PATH,
    '-map',
    '0:v:0',
    '-map',
    '1:a:0',
    '-map',
    '2:v:0',
    '-c:v:0',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '20',
    '-pix_fmt',
    'yuv420p',
    '-r',
    String(fps),
    ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-ar',
    '44100',
    '-ac',
    '2',
    '-c:v:1',
    'mjpeg',
    '-disposition:v:1',
    'attached_pic',
    '-movflags',
    '+faststart',
    '-t',
    totalOutSec.toFixed(3),
    FINAL_MP4,
  ]);

  const finalProbe = await probeMedia(FINAL_MP4);
  console.log(`[FATES-MUX] DONE: ${FINAL_MP4} | ${finalProbe.durationSec.toFixed(2)}s | ${finalProbe.width}x${finalProbe.height}`);
}

main().catch((err) => {
  console.error('[FATES-MUX] FAILED:', err);
  process.exit(1);
});
