import { spawn } from 'node:child_process';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';
import {
  buildAnimalRainStageHtml,
  type AnimalRainBeatTiming,
  type AnimalRainCutWindow,
  type AnimalRainTimelineConfig,
} from './animalRainHtml.ts';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import { synthesizeVoiceWav } from './gemini.ts';
import { probeMedia, renderPortraitThumbnailJpg, runCmd } from './media.ts';
import { MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { ProductionJob } from './types.ts';

export const ANIMAL_RAIN_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'Aasman Se Zinda Machliyan Aur Mendak Ki Barish?! 😱 100% Sachai! #Shorts',
    'Duniya Ki Ajeeb Tareen Barish — Aasman Se Girti Hain Machliyan! 🐟🌧️ #Shorts',
    'Baarish Mein Machliyan Kaise Girti Hain? Science Ka Hairan Kun Sach! #Shorts',
  ],
  description:
    'Kya aap jante hain duniya mein aisi jagah bhi hai jahan baarish mein paani ke sath zinda machliyan aur mendak aasman se girte hain? Honduras ke Yoro shehar mein har saal toofan ke baad galiyon mein hazaron machliyan milti hain — aur iske peeche chhupa hai ek taqatwar waterspout tornado aur atmospheric updraft ka hairan kun science!\n\nVideo pasand aaye to LIKE, SHARE aur aisi hi hairan kun haqeeqaton ke liye MR MEER OFFICIAL ko SUBSCRIBE zaroor karein! 🔔\n\nChannel: Mr Meer Official (@MRMEEROFFICIAL)\n\n#Shorts #FactsInUrdu #AnimalRain #MrMeerOfficial #AmazingFacts #ScienceFacts #UrduFacts #UnknownFacts #YouTubeShorts #RainingFish',
  tags: 'mr meer official, raining fish, animal rain, aasman se machliyon ki barish, mendak ki barish, raining frogs, lluvia de peces honduras, yoro fish rain, waterspout tornado, amazing facts in urdu, facts in roman urdu, science facts urdu, shocking facts shorts, youtube shorts pakistan, viral facts hindi urdu, unknown facts, mysterious rain, qudrat ka raaz, nature facts shorts',
  hashtags: ['#Shorts', '#MrMeerOfficial', '#FactsInUrdu', '#AnimalRain', '#AmazingFacts'],
};

interface AnimalRainAssets {
  sfxThunderCrack: string;
  sfxThunderRumble: string;
  sfxRainBed: string;
  sfxSplashBig: string;
  sfxSplashQuick: string;
  sfxFrogCroak: string;
  sfxWhooshFast: string;
  sfxWhooshDeep: string;
  sfxImpactBig: string;
  sfxTechSlide: string;
  sfxTechSelect: string;
  musicTrack: string;
  vidStorm: string;
  vidRain1: string;
  vidRain2: string;
  vidOcean: string;
  vidFish: string;
  vidFrog1: string;
  vidFrog2: string;
  imgRainFishHook: string;
  imgWaterspout: string;
  imgCloudVortex: string;
  imgHondurasStreet: string;
  imgFrogFinale: string;
}

async function fetchToCache(url: string, outPath: string): Promise<string> {
  if (fsSync.existsSync(outPath) && fsSync.statSync(outPath).size > 2048) {
    return outPath;
  }
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MrMeerOfficialStudio/1.0)' },
  });
  if (!res.ok) {
    throw new Error(`Failed downloading asset ${url} (${res.status})`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(outPath, buf);
  return outPath;
}

async function trimAndNormalizeSfx(
  inFile: string,
  outWav: string,
  startSec: number,
  durSec: number,
  extraFilter = ''
): Promise<string> {
  const af = [
    `atrim=start=${startSec.toFixed(3)}:duration=${durSec.toFixed(3)}`,
    'asetpts=PTS-STARTPTS',
    'afade=t=in:st=0:d=0.015',
    `afade=t=out:st=${Math.max(0.05, durSec - 0.12).toFixed(3)}:d=0.12`,
    ...(extraFilter ? [extraFilter] : []),
  ].join(',');

  await runCmd('ffmpeg', [
    '-y',
    '-i',
    inFile,
    '-af',
    af,
    '-ar',
    '44100',
    '-ac',
    '2',
    '-c:a',
    'pcm_s16le',
    outWav,
  ]);
  return outWav;
}

async function prepareAnimalRainAssets(workDir: string): Promise<AnimalRainAssets> {
  const rainCache = path.resolve(process.cwd(), '.work', 'real_media_animal_rain');
  const sharedCache = path.resolve(process.cwd(), '.work', 'real_media');
  await fs.mkdir(rainCache, { recursive: true });
  await fs.mkdir(sharedCache, { recursive: true });

  const [
    rawThunder1,
    rawThunder2,
    rawRain,
    rawSplash1,
    rawSplash2,
    rawFrog,
    rawWhooshFast,
    rawWhooshDeep,
    rawImpactBig,
    rawTechSlide,
    rawTechSelect,
    musicTrack,
    vidStorm,
    vidRain1,
    vidRain2,
    vidOcean,
    vidFish,
    vidFrog1,
    vidFrog2,
  ] = await Promise.all([
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/1287/1287-preview.mp3', path.join(rainCache, 'sfx_thunder2.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/2390/2390-preview.mp3', path.join(rainCache, 'sfx_thunder.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/2393/2393-preview.mp3', path.join(rainCache, 'sfx_rain.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/1311/1311-preview.mp3', path.join(rainCache, 'sfx_splash1.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/1180/1180-preview.mp3', path.join(rainCache, 'sfx_splash2.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/1241/1241-preview.mp3', path.join(rainCache, 'sfx_frog.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/1492/1492-preview.mp3', path.join(sharedCache, 'sfx_whoosh_fast.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/1143/1143-preview.mp3', path.join(sharedCache, 'sfx_whoosh_deep.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/788/788-preview.mp3', path.join(sharedCache, 'sfx_impact_big.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/3120/3120-preview.mp3', path.join(sharedCache, 'sfx_tech_slide.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/3124/3124-preview.mp3', path.join(sharedCache, 'sfx_tech_select.mp3')),
    fetchToCache('https://assets.mixkit.co/music/188/188.mp3', path.join(sharedCache, 'music_echoes_188.mp3')),
    fetchToCache('https://assets.mixkit.co/videos/47948/47948-720.mp4', path.join(rainCache, 'vid_storm1.mp4')),
    fetchToCache('https://assets.mixkit.co/videos/25375/25375-720.mp4', path.join(rainCache, 'vid_rain1.mp4')),
    fetchToCache('https://assets.mixkit.co/videos/6890/6890-720.mp4', path.join(rainCache, 'vid_rain2.mp4')),
    fetchToCache('https://assets.mixkit.co/videos/15169/15169-720.mp4', path.join(rainCache, 'vid_ocean1.mp4')),
    fetchToCache('https://assets.mixkit.co/videos/44974/44974-720.mp4', path.join(rainCache, 'vid_fish1.mp4')),
    fetchToCache('https://assets.mixkit.co/videos/11162/11162-720.mp4', path.join(rainCache, 'vid_frog1.mp4')),
    fetchToCache('https://assets.mixkit.co/videos/1463/1463-720.mp4', path.join(rainCache, 'vid_frog2.mp4')),
  ]);

  const [
    sfxThunderCrack,
    sfxThunderRumble,
    sfxRainBed,
    sfxSplashQuick,
    sfxSplashBig,
    sfxFrogCroak,
    sfxWhooshFast,
    sfxWhooshDeep,
    sfxImpactBig,
    sfxTechSlide,
    sfxTechSelect,
  ] = await Promise.all([
    trimAndNormalizeSfx(rawThunder1, path.join(workDir, 'sfx_thunder_crack.wav'), 0.14, 3.2, 'volume=1.15'),
    trimAndNormalizeSfx(rawThunder2, path.join(workDir, 'sfx_thunder_rumble.wav'), 0.65, 4.5, 'volume=0.85'),
    trimAndNormalizeSfx(rawRain, path.join(workDir, 'sfx_rain_bed.wav'), 0.0, 14.0, 'volume=0.36'),
    trimAndNormalizeSfx(rawSplash1, path.join(workDir, 'sfx_splash_quick.wav'), 0.11, 1.1, 'volume=1.10'),
    trimAndNormalizeSfx(rawSplash2, path.join(workDir, 'sfx_splash_big.wav'), 0.0, 1.9, 'volume=1.05'),
    trimAndNormalizeSfx(rawFrog, path.join(workDir, 'sfx_frog_croak.wav'), 1.28, 2.2, 'volume=1.25'),
    trimAndNormalizeSfx(rawWhooshFast, path.join(workDir, 'sfx_whoosh_fast.wav'), 0.48, 0.85, 'volume=1.05'),
    trimAndNormalizeSfx(rawWhooshDeep, path.join(workDir, 'sfx_whoosh_deep.wav'), 0.22, 1.25, 'volume=1.05'),
    trimAndNormalizeSfx(rawImpactBig, path.join(workDir, 'sfx_impact_big.wav'), 1.12, 1.9, 'volume=1.05'),
    trimAndNormalizeSfx(rawTechSlide, path.join(workDir, 'sfx_tech_slide.wav'), 0.0, 1.35, 'volume=2.0'),
    trimAndNormalizeSfx(rawTechSelect, path.join(workDir, 'sfx_tech_select.wav'), 0.0, 0.52, 'volume=1.35'),
  ]);

  const imgDir = path.resolve(process.cwd(), 'src/assets/images');
  const findImg = async (prefix: string) => {
    const files = await fs.readdir(imgDir);
    const match = files.find((f) => f.startsWith(prefix));
    if (!match) throw new Error(`Missing cinema plate ${prefix}`);
    return path.join(imgDir, match);
  };

  const [imgRainFishHook, imgWaterspout, imgCloudVortex, imgHondurasStreet, imgFrogFinale] = await Promise.all([
    findImg('rain_fish_hook_'),
    findImg('waterspout_tornado_ocean_'),
    findImg('cloud_vortex_diagram_'),
    findImg('honduras_fish_rain_street_'),
    findImg('frog_rain_finale_'),
  ]);

  return {
    sfxThunderCrack,
    sfxThunderRumble,
    sfxRainBed,
    sfxSplashBig,
    sfxSplashQuick,
    sfxFrogCroak,
    sfxWhooshFast,
    sfxWhooshDeep,
    sfxImpactBig,
    sfxTechSlide,
    sfxTechSelect,
    musicTrack,
    vidStorm,
    vidRain1,
    vidRain2,
    vidOcean,
    vidFish,
    vidFrog1,
    vidFrog2,
    imgRainFishHook,
    imgWaterspout,
    imgCloudVortex,
    imgHondurasStreet,
    imgFrogFinale,
  };
}

async function normalizeDocumentaryVoice(inWav: string, outWav: string, tempo: number): Promise<number> {
  const tempoPart = Math.abs(tempo - 1.0) < 0.02 ? '' : `atempo=${tempo.toFixed(3)},`;
  const af = `${tempoPart}${MR_MEER_LOCKED_SPEC.voiceMasterFilter}`;
  await runCmd('ffmpeg', [
    '-y',
    '-i',
    inWav,
    '-af',
    af,
    '-ar',
    '44100',
    '-ac',
    '1',
    '-c:a',
    'pcm_s16le',
    outWav,
  ]);
  return (await probeMedia(outWav)).durationSec;
}

async function mixTimedTracks(
  inputs: Array<{ path: string; startSec: number; gain?: number }>,
  totalSec: number,
  outWav: string
): Promise<void> {
  if (inputs.length === 0) {
    await runCmd('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      `anullsrc=r=44100:cl=stereo:d=${totalSec.toFixed(3)}`,
      outWav,
    ]);
    return;
  }
  const args: string[] = ['-y', '-f', 'lavfi', '-i', `anullsrc=r=44100:cl=stereo:d=${totalSec.toFixed(3)}`];
  const filters: string[] = [];
  const mixLabels: string[] = ['[0:a]'];

  inputs.forEach((inp, idx) => {
    args.push('-i', inp.path);
    const delayMs = Math.max(0, Math.round(inp.startSec * 1000));
    const gain = inp.gain ?? 1.0;
    const lbl = `[a${idx}]`;
    filters.push(
      `[${idx + 1}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=${gain.toFixed(2)},adelay=${delayMs}|${delayMs}${lbl}`
    );
    mixLabels.push(lbl);
  });

  filters.push(`${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:normalize=0[outa]`);
  args.push('-filter_complex', filters.join(';'), '-map', '[outa]', '-ar', '44100', '-ac', '2', outWav);
  await runCmd('ffmpeg', args, 150000);
}

async function extractVideoCutFrames(
  videoPath: string,
  outDir: string,
  startSec: number,
  durSec: number,
  fps: number,
  gradeFilter: string
): Promise<number> {
  await fs.mkdir(outDir, { recursive: true });
  await runCmd('ffmpeg', [
    '-y',
    '-ss',
    startSec.toFixed(2),
    '-t',
    durSec.toFixed(2),
    '-i',
    videoPath,
    '-vf',
    `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=${fps}${gradeFilter}`,
    '-q:v',
    '3',
    path.join(outDir, 'f_%04d.jpg'),
  ]);
  const files = await fs.readdir(outDir);
  return files.filter((f) => f.endsWith('.jpg')).length;
}

async function startStageAssetServer(
  stageHtml: string,
  mediaRoot: string,
  imageMap: Record<string, string>
): Promise<{ port: number; close: () => Promise<void> }> {
  const server = http.createServer(async (req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    if (reqPath === '/' || reqPath === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(stageHtml);
      return;
    }
    if (imageMap[reqPath]) {
      const f = imageMap[reqPath];
      if (fsSync.existsSync(f)) {
        res.writeHead(200, { 'Content-Type': 'image/jpeg' });
        fsSync.createReadStream(f).pipe(res);
        return;
      }
    }
    if (reqPath.startsWith('/seq/')) {
      const rel = reqPath.slice('/seq/'.length).replace(/\.\./g, '');
      const f = path.join(mediaRoot, rel);
      if (fsSync.existsSync(f)) {
        res.writeHead(200, { 'Content-Type': 'image/jpeg' });
        fsSync.createReadStream(f).pipe(res);
        return;
      }
    }
    res.writeHead(404);
    res.end('Not found');
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return {
    port,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

export async function produceAnimalRainShort(params: {
  job: ProductionJob;
  outputDir: string;
  workDir: string;
  updateJob: (progress: number, stage: string, message?: string) => void;
}): Promise<{ videoUrl: string; thumbnailUrl: string; downloadName: string; probe: ProductionJob['probe'] }> {
  const { job, outputDir, workDir, updateJob } = params;
  const W = MR_MEER_LOCKED_SPEC.portraitWidth;
  const H = MR_MEER_LOCKED_SPEC.portraitHeight;
  const FPS = MR_MEER_LOCKED_SPEC.fps;

  const beatsInput = [
    {
      id: 'hook',
      text: 'Ruko! Kya hoga agar achanak aasman se baarish ke bajaye zinda machliyan aur mendak girne lagein?',
    },
    {
      id: 'shock',
      text: 'Yeh koi kahani nahi — duniya ke kai shehron mein yeh ajeeb barish sach mein hoti hai!',
    },
    {
      id: 'honduras',
      text: 'Honduras ke Yoro shehar mein har saal toofan ke baad galiyon mein hazaron zinda machliyan milti hain!',
    },
    {
      id: 'waterspout',
      text: 'Par yeh samandar se aasman mein kaise pahunchti hain? Iska raaz hai ek taqatwar waterspout tornado!',
    },
    {
      id: 'updraft',
      text: 'Jab yeh bhanwar paani se guzarta hai, to halka wazan aur machliyan seedha badalon mein khinch jaati hain!',
    },
    {
      id: 'frog_drop',
      text: 'Meelon door jab hawa kamzor padti hai, to badal wahi machliyan aur mendak zameen par barsa dete hain!',
    },
    {
      id: 'finale',
      text: 'Agar aapke shehar mein aisi barish ho toh kya karenge? Comment mein batayein aur Mr Meer Official subscribe karein!',
    },
  ];

  const completedSteps: string[] = [];
  const completedBeats: number[] = [];
  const pushCheckpoint = async (
    status: 'running' | 'completed' | 'failed',
    progress: number,
    stage: string,
    nextStep: string,
    extra?: { videoUrl?: string; thumbnailUrl?: string; downloadName?: string; durationSec?: number }
  ) => {
    await saveProjectCheckpoint({
      jobId: job.id,
      topic: job.title,
      categoryName: job.categoryName,
      format: '9:16',
      targetDurationLabel: '40–60s',
      routeEndpoint: '/api/render-animal-rain-short',
      status,
      progress,
      stage,
      completedSteps: [...completedSteps],
      nextStep,
      beatCount: beatsInput.length,
      completedBeats: [...completedBeats],
      workDir,
      seoPack: ANIMAL_RAIN_SEO_PACK,
      ...extra,
      updatedAt: new Date().toISOString(),
    });
  };

  await pushCheckpoint('running', 6, 'Real Assets', 'Download HD Mixkit storm/ocean/fish/frog video clips & Foley');
  updateJob(6, 'Real Assets', 'Downloading 7 real HD Mixkit storm/ocean/fish/frog video clips & real Foley SFX...');
  const assets = await prepareAnimalRainAssets(workDir);
  completedSteps.push('real_assets_ready');

  updateJob(14, 'Documentary Voice', 'Synthesizing heavy baritone Charon documentary voiceover via Gemini TTS...');
  const rawWavs: string[] = [];
  const rawDurs: number[] = [];
  for (let i = 0; i < beatsInput.length; i++) {
    const rawPath = path.join(workDir, `vo_raw_${i}.wav`);
    const buf = await synthesizeVoiceWav({
      text: beatsInput[i].text,
      voiceName: MR_MEER_LOCKED_SPEC.voiceName,
      style: MR_MEER_LOCKED_SPEC.voiceStyle,
    });
    await fs.writeFile(rawPath, buf);
    const d = (await probeMedia(rawPath)).durationSec;
    rawWavs.push(rawPath);
    rawDurs.push(d);
    completedBeats.push(i);
    await pushCheckpoint('running', 16 + i * 3, 'Documentary Voice', i + 1 < beatsInput.length ? `Synthesize Beat ${i + 2}/${beatsInput.length}` : 'Extract real video cuts');
    updateJob(16 + i * 3, 'Documentary Voice', `Beat ${i + 1}/7 Charon voice ready (${d.toFixed(2)}s)`);
  }
  completedSteps.push('voice_beats_ready');

  // Strictly lock duration between 44s and 56s (user asked for 40 to 60s) with zero cutoff on final CTA
  const rawSum = rawDurs.reduce((a, b) => a + b, 0);
  const gapSec = 0.22;
  const targetMaxVoice = 52.5;
  const targetMinVoice = 42.0;
  let tempo = 1.04;
  if (rawSum > targetMaxVoice) {
    tempo = Math.min(1.38, rawSum / targetMaxVoice);
  } else if (rawSum < targetMinVoice) {
    tempo = Math.max(0.88, rawSum / targetMinVoice);
  }

  const beatTimings: AnimalRainBeatTiming[] = [];
  const normWavs: string[] = [];
  let cursor = 0.16;
  for (let i = 0; i < beatsInput.length; i++) {
    const nw = path.join(workDir, `vo_norm_${i}.wav`);
    const dur = await normalizeDocumentaryVoice(rawWavs[i], nw, tempo);
    normWavs.push(nw);
    beatTimings.push({
      id: beatsInput[i].id,
      startSec: cursor,
      endSec: cursor + dur,
      text: beatsInput[i].text,
    });
    cursor += dur + gapSec;
  }

  const endThumbDur = MR_MEER_LOCKED_SPEC.endPortraitThumbnailSec;
  const contentDurationSec = Math.max(43.0, Math.min(58.5, cursor + 0.15));
  const totalDurationSec = contentDurationSec + endThumbDur;
  const thumbnailStartSec = contentDurationSec;

  const b0 = beatTimings[0];
  const b1 = beatTimings[1];
  const b2 = beatTimings[2];
  const b3 = beatTimings[3];
  const b4 = beatTimings[4];
  const b5 = beatTimings[5];
  const b6 = beatTimings[6];

  const flashImpactSec = b0.startSec + (b0.endSec - b0.startSec) * 0.45;
  const b1MidSec = b1.startSec + (b1.endSec - b1.startSec) * 0.52;
  const hondurasStreetSec = b2.startSec + (b2.endSec - b2.startSec) * 0.42;
  const waterspoutRevealSec = b3.startSec + (b3.endSec - b3.startSec) * 0.44;
  const updraftScanSec = b4.startSec + (b4.endSec - b4.startSec) * 0.45;
  const frogCut2Sec = b5.startSec + (b5.endSec - b5.startSec) * 0.52;

  updateJob(40, 'Real Video Cuts', 'Extracting 7 real HD Mixkit live-action storm, ocean, fish & frog clips at 24fps...');
  const seqRoot = path.join(workDir, 'seq');
  const [cntStorm, cntRain1, cntRain2, cntOcean, cntFish, cntFrog1, cntFrog2] = await Promise.all([
    extractVideoCutFrames(
      assets.vidStorm,
      path.join(seqRoot, 'storm'),
      0.5,
      Math.max(1.5, flashImpactSec + 0.15),
      FPS,
      ',eq=contrast=1.15:saturation=0.92:brightness=-0.04'
    ),
    extractVideoCutFrames(
      assets.vidRain1,
      path.join(seqRoot, 'rain1'),
      1.0,
      Math.max(1.5, b1MidSec - b1.startSec + 0.15),
      FPS,
      ',eq=contrast=1.12:saturation=0.95:brightness=-0.03'
    ),
    extractVideoCutFrames(
      assets.vidRain2,
      path.join(seqRoot, 'rain2'),
      1.0,
      Math.max(1.5, hondurasStreetSec - b1MidSec + 0.15),
      FPS,
      ',eq=contrast=1.10:saturation=0.88:brightness=-0.05'
    ),
    extractVideoCutFrames(
      assets.vidOcean,
      path.join(seqRoot, 'ocean'),
      2.0,
      Math.max(1.5, waterspoutRevealSec - b3.startSec + 0.15),
      FPS,
      ',eq=contrast=1.16:saturation=0.72:brightness=-0.08'
    ),
    extractVideoCutFrames(
      assets.vidFish,
      path.join(seqRoot, 'fish'),
      1.0,
      Math.max(1.5, updraftScanSec - b4.startSec + 0.15),
      FPS,
      ',eq=contrast=1.12:saturation=1.10:brightness=-0.02'
    ),
    extractVideoCutFrames(
      assets.vidFrog1,
      path.join(seqRoot, 'frog1'),
      0.5,
      Math.max(1.5, frogCut2Sec - b5.startSec + 0.15),
      FPS,
      ',eq=contrast=1.10:saturation=1.12:brightness=-0.02'
    ),
    extractVideoCutFrames(
      assets.vidFrog2,
      path.join(seqRoot, 'frog2'),
      0.8,
      Math.max(1.5, b6.startSec - frogCut2Sec + 0.15),
      FPS,
      ',eq=contrast=1.12:saturation=1.08:brightness=-0.03'
    ),
  ]);

  const cuts: AnimalRainCutWindow[] = [
    {
      id: 'cut1_storm_lightning',
      startSec: 0,
      endSec: flashImpactSec,
      kind: 'video_seq',
      assetBase: '/seq/storm',
      frameCount: cntStorm,
      fps: FPS,
      motion: 'push_in',
    },
    {
      id: 'cut2_fish_rain_hook',
      startSec: flashImpactSec,
      endSec: b1.startSec,
      kind: 'image',
      assetBase: '/img/rain_fish_hook.jpg',
      motion: 'impact_crack',
    },
    {
      id: 'cut3_real_rain_downpour',
      startSec: b1.startSec,
      endSec: b1MidSec,
      kind: 'video_seq',
      assetBase: '/seq/rain1',
      frameCount: cntRain1,
      fps: FPS,
      motion: 'push_in',
    },
    {
      id: 'cut4_real_monsoon',
      startSec: b1MidSec,
      endSec: hondurasStreetSec,
      kind: 'video_seq',
      assetBase: '/seq/rain2',
      frameCount: cntRain2,
      fps: FPS,
      motion: 'pull_out',
    },
    {
      id: 'cut5_honduras_street',
      startSec: hondurasStreetSec,
      endSec: b3.startSec,
      kind: 'image',
      assetBase: '/img/honduras_street.jpg',
      motion: 'push_in',
    },
    {
      id: 'cut6_real_ocean_storm',
      startSec: b3.startSec,
      endSec: waterspoutRevealSec,
      kind: 'video_seq',
      assetBase: '/seq/ocean',
      frameCount: cntOcean,
      fps: FPS,
      motion: 'push_in',
    },
    {
      id: 'cut7_waterspout_vortex',
      startSec: waterspoutRevealSec,
      endSec: b4.startSec,
      kind: 'image',
      assetBase: '/img/waterspout.jpg',
      motion: 'vortex_zoom',
    },
    {
      id: 'cut8_real_fish_underwater',
      startSec: b4.startSec,
      endSec: updraftScanSec,
      kind: 'video_seq',
      assetBase: '/seq/fish',
      frameCount: cntFish,
      fps: FPS,
      motion: 'pull_out',
    },
    {
      id: 'cut9_cloud_updraft_science',
      startSec: updraftScanSec,
      endSec: b5.startSec,
      kind: 'image',
      assetBase: '/img/cloud_vortex.jpg',
      motion: 'xray_scan',
    },
    {
      id: 'cut10_real_frog_rain',
      startSec: b5.startSec,
      endSec: frogCut2Sec,
      kind: 'video_seq',
      assetBase: '/seq/frog1',
      frameCount: cntFrog1,
      fps: FPS,
      motion: 'push_in',
    },
    {
      id: 'cut11_real_frog_branch',
      startSec: frogCut2Sec,
      endSec: b6.startSec,
      kind: 'video_seq',
      assetBase: '/seq/frog2',
      frameCount: cntFrog2,
      fps: FPS,
      motion: 'pull_out',
    },
    {
      id: 'cut12_finale_cta',
      startSec: b6.startSec,
      endSec: totalDurationSec,
      kind: 'image',
      assetBase: '/img/frog_finale.jpg',
      motion: 'safe_glow',
    },
  ];

  const timelineCfg: AnimalRainTimelineConfig = {
    totalDurationSec,
    thumbnailStartSec,
    flashImpactSec,
    b1MidSec,
    waterspoutRevealSec,
    updraftScanSec,
    frogCut2Sec,
    beats: beatTimings,
    cuts,
    channelName: MR_MEER_LOCKED_SPEC.channelUpper,
    channelHandle: MR_MEER_LOCKED_SPEC.channelHandle,
  };

  updateJob(50, 'Studio Sound Mix', 'Mixing real thunder cracks, heavy rain ambience, water splashes, frog croaks & ducked score...');
  const voiceInputs = beatTimings.map((bt, idx) => ({
    path: normWavs[idx],
    startSec: bt.startSec,
    gain: 1.55,
  }));

  const sfxInputs: Array<{ path: string; startSec: number; gain: number }> = [
    { path: assets.sfxThunderCrack, startSec: 0.05, gain: 0.92 },
    { path: assets.sfxRainBed, startSec: 0.10, gain: 0.45 },
    { path: assets.sfxImpactBig, startSec: flashImpactSec, gain: 0.78 },
    { path: assets.sfxSplashBig, startSec: flashImpactSec + 0.06, gain: 0.85 },
    { path: assets.sfxWhooshFast, startSec: Math.max(0, b1.startSec - 0.14), gain: 0.65 },
    { path: assets.sfxRainBed, startSec: b1MidSec, gain: 0.40 },
    { path: assets.sfxWhooshFast, startSec: Math.max(0, hondurasStreetSec - 0.12), gain: 0.65 },
    { path: assets.sfxSplashQuick, startSec: hondurasStreetSec + 0.25, gain: 0.78 },
    { path: assets.sfxThunderRumble, startSec: b3.startSec, gain: 0.72 },
    { path: assets.sfxWhooshDeep, startSec: Math.max(0, waterspoutRevealSec - 0.16), gain: 0.85 },
    { path: assets.sfxImpactBig, startSec: waterspoutRevealSec, gain: 0.75 },
    { path: assets.sfxSplashBig, startSec: b4.startSec + 0.10, gain: 0.80 },
    { path: assets.sfxTechSlide, startSec: updraftScanSec, gain: 0.85 },
    { path: assets.sfxWhooshFast, startSec: Math.max(0, b5.startSec - 0.14), gain: 0.70 },
    { path: assets.sfxFrogCroak, startSec: b5.startSec + 0.35, gain: 0.92 },
    { path: assets.sfxSplashQuick, startSec: frogCut2Sec + 0.15, gain: 0.72 },
    { path: assets.sfxWhooshDeep, startSec: Math.max(0, b6.startSec - 0.14), gain: 0.72 },
    { path: assets.sfxTechSelect, startSec: b6.startSec + 0.30, gain: 0.82 },
  ];

  const voiceTrackWav = path.join(workDir, 'voice_track.wav');
  const sfxTrackWav = path.join(workDir, 'sfx_track.wav');
  const musicWav = path.join(workDir, 'bg_music.wav');
  const mixedAudioWav = path.join(workDir, 'final_mixed_audio.wav');

  await Promise.all([
    mixTimedTracks(voiceInputs, totalDurationSec, voiceTrackWav),
    mixTimedTracks(sfxInputs, totalDurationSec, sfxTrackWav),
    runCmd('ffmpeg', [
      '-y',
      '-stream_loop',
      '-1',
      '-ss',
      '16.0',
      '-i',
      assets.musicTrack,
      '-t',
      (totalDurationSec + 0.4).toFixed(2),
      '-af',
      `afade=t=in:st=0:d=0.5,afade=t=out:st=${Math.max(1, totalDurationSec - 1.4).toFixed(2)}:d=1.4`,
      '-ar',
      '44100',
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
      musicWav,
    ]),
  ]);

  await runCmd('ffmpeg', [
    '-y',
    '-i',
    musicWav,
    '-i',
    voiceTrackWav,
    '-i',
    sfxTrackWav,
    '-filter_complex',
    MR_MEER_LOCKED_SPEC.dualDuckMixFilter,
    '-map',
    '[outa]',
    '-ar',
    '44100',
    '-ac',
    '2',
    mixedAudioWav,
  ]);

  updateJob(56, 'Cinema Motion Render', 'Rendering 1080x1920 Mr Meer Official Animal Rain Short with 7 real video cuts...');
  const stageHtml = buildAnimalRainStageHtml(timelineCfg);
  const assetSrv = await startStageAssetServer(stageHtml, seqRoot, {
    '/img/rain_fish_hook.jpg': assets.imgRainFishHook,
    '/img/waterspout.jpg': assets.imgWaterspout,
    '/img/cloud_vortex.jpg': assets.imgCloudVortex,
    '/img/honduras_street.jpg': assets.imgHondurasStreet,
    '/img/frog_finale.jpg': assets.imgFrogFinale,
  });

  const safeSlug = `mr-meer-official-short-${job.id}`;
  const finalFilename = `${safeSlug}.mp4`;
  const thumbFilename = `${safeSlug}-thumb.jpg`;
  const finalOutPath = path.join(outputDir, finalFilename);
  const thumbOutPath = path.join(outputDir, thumbFilename);

  const candidateExes = [
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    chromium.executablePath(),
  ];
  const resolvedExe = candidateExes.find((p) => fsSync.existsSync(p));

  const browser = await chromium.launch({
    ...(resolvedExe ? { executablePath: resolvedExe } : {}),
    headless: true,
    args: ['--no-sandbox', '--disable-gpu-sandbox'],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: W, height: H },
      deviceScaleFactor: 1,
    });
    const pageA = await context.newPage();
    const pageB = await context.newPage();
    await Promise.all([
      pageA.goto(`http://127.0.0.1:${assetSrv.port}/`, { waitUntil: 'networkidle' }),
      pageB.goto(`http://127.0.0.1:${assetSrv.port}/`, { waitUntil: 'networkidle' }),
    ]);
    await Promise.all([
      pageA.waitForFunction(() => Boolean((window as unknown as { __STAGE_READY__?: boolean }).__STAGE_READY__), { timeout: 45000 }),
      pageB.waitForFunction(() => Boolean((window as unknown as { __STAGE_READY__?: boolean }).__STAGE_READY__), { timeout: 45000 }),
    ]);

    const totalFrames = Math.ceil(totalDurationSec * FPS);
    const ff = spawn(
      'ffmpeg',
      [
        '-y',
        '-f',
        'image2pipe',
        '-vcodec',
        'mjpeg',
        '-framerate',
        String(FPS),
        '-i',
        '-',
        '-i',
        mixedAudioWav,
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-shortest',
        '-movflags',
        '+faststart',
        finalOutPath,
      ],
      { stdio: ['pipe', 'pipe', 'pipe'] }
    );

    let ffStderr = '';
    ff.stderr.on('data', (d) => {
      ffStderr += d.toString();
    });

    for (let f = 0; f < totalFrames; f += 2) {
      const f1 = f;
      const f2 = f + 1 < totalFrames ? f + 1 : -1;
      const p1 = pageA.evaluate(
        (sec) => (window as unknown as { renderFrameJpeg: (s: number) => string }).renderFrameJpeg(sec),
        f1 / FPS
      );
      const p2 =
        f2 >= 0
          ? pageB.evaluate(
              (sec) => (window as unknown as { renderFrameJpeg: (s: number) => string }).renderFrameJpeg(sec),
              f2 / FPS
            )
          : Promise.resolve(null);

      const [b64A, b64B] = await Promise.all([p1, p2]);
      const pair: Buffer[] = [Buffer.from(b64A, 'base64')];
      if (b64B && f2 >= 0) pair.push(Buffer.from(b64B, 'base64'));

      for (const buf of pair) {
        if (!ff.stdin.write(buf)) {
          await new Promise<void>((resolve) => ff.stdin.once('drain', () => resolve()));
        }
      }
      if (f % 72 === 0) {
        updateJob(58 + Math.round((f / totalFrames) * 36), 'Cinema Motion Render', `Rendered ${f}/${totalFrames} frames`);
      }
    }
    ff.stdin.end();

    const exitCode = await new Promise<number>((resolve) => ff.on('close', (code) => resolve(code ?? 1)));
    if (exitCode !== 0) {
      throw new Error(`FFmpeg encoding failed (${exitCode}): ${ffStderr.slice(-500)}`);
    }
  } finally {
    await browser.close().catch(() => {});
    await assetSrv.close().catch(() => {});
  }

  const probe = await probeMedia(finalOutPath);
  if (probe.videoCodec !== 'h264' || probe.audioCodec !== 'aac' || probe.durationSec < 38) {
    throw new Error(`FFprobe verification failed: ${JSON.stringify(probe)}`);
  }

  await renderPortraitThumbnailJpg({
    bgImagePath: assets.imgRainFishHook,
    topLine: 'AASMAN SE MACHLIYON',
    highlightLine: 'KI BARISH?!',
    bottomHook: '100% SACHAI · SCIENCE RAAZ!',
    accentHex: '#38BDF8',
    outPath: thumbOutPath,
  });

  completedSteps.push('video_encoded', 'portrait_thumbnail_ready');
  await pushCheckpoint('completed', 100, 'Verified & Ready', 'Completed', {
    videoUrl: `/outputs/${finalFilename}`,
    thumbnailUrl: `/outputs/${thumbFilename}`,
    downloadName: finalFilename,
    durationSec: probe.durationSec,
  });

  updateJob(
    100,
    'Verified & Ready',
    `Rendered ${probe.durationSec.toFixed(1)}s 1080x1920 H.264 + AAC Short (Mr Meer Official + Charon Documentary Voice + Topic Question CTA + Portrait Thumbnail).`
  );
  return {
    videoUrl: `/outputs/${finalFilename}`,
    thumbnailUrl: `/outputs/${thumbFilename}`,
    downloadName: finalFilename,
    probe,
  };
}
