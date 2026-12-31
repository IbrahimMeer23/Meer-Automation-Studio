import { spawn } from 'node:child_process';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';
import {
  buildAirparkStageHtml,
  type AirparkBeatTiming,
  type AirparkCutWindow,
  type AirparkTimelineConfig,
} from './airparkHtml.ts';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import { synthesizeVoiceWav } from './gemini.ts';
import { probeMedia, renderPortraitThumbnailJpg, runCmd } from './media.ts';
import { MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { ProductionJob } from './types.ts';

export const AIRPARK_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'Ek Aisa Gaon Jahan Har Ghar Mein Apna Private Airplane Hai! ✈️😱 #Shorts',
    'Yahan Sadkon Par Car Nahi Jahaz Chalte Hain! Cameron Airpark California 🛫 #Shorts',
    'Ghar Ke Garage Se Seedha Runway! Duniya Ka Sabse Anokha Gaon ✈️ #Shorts',
  ],
  description:
    'Kya aap yaqeen karenge ke America ke California mein ek aisa anokha gaon bhi hai jahan subah log daftar jaane ke liye apni garage se car nahi balki apna private airplane bahar nikalte hain? Cameron Airpark mein sadkein poori 100 foot chauri aur street signs chhote banaye gaye hain taake planes aasani se taxi karke seedha runway par fly kar sakein!\n\nAap bataiye: agar aapke mohalle mein bhi runway hota toh aap car lete ya apna jahaz? Comment mein zaroor batayein aur MR MEER OFFICIAL ko SUBSCRIBE karein! 🔔\n\nChannel: Mr Meer Official (@MRMEEROFFICIAL)\n\n#Shorts #MrMeerOfficial #CameronAirpark #FactsInUrdu #AmazingFacts #AirplaneVillage #UrduFacts #UnknownFacts #AviationFacts #YouTubeShorts',
  tags: 'mr meer official, cameron airpark california, airplane village, gaon jahan har ghar mein jahaz, sadkon par jahaz, fly in community, private plane garage, amazing facts in urdu, facts in roman urdu, shocking facts shorts, youtube shorts pakistan, viral facts hindi urdu, unknown facts, aviation facts shorts, airpark residential',
  hashtags: ['#Shorts', '#MrMeerOfficial', '#CameronAirpark', '#FactsInUrdu', '#AmazingFacts'],
  pinnedComment:
    'Agar aapke mohalle mein bhi ghar ke bahar runway hota, toh aap pehle car khareedte ya apna chhota airplane? 👇✈️ Comment mein batayein!',
};

interface AirparkAssets {
  sfxClockTickSlow: string;
  sfxClockTickFast: string;
  sfxCountdownBeep: string;
  sfxPropellerFlyby: string;
  sfxPropellerRev: string;
  sfxWhooshFast: string;
  sfxWhooshDeep: string;
  sfxImpactBig: string;
  sfxTechSlide: string;
  sfxTechSelect: string;
  musicMysteryBed: string;
  rawClockTick1048: string;
  rawClockTick1045: string;
  vidSmallPlaneTaxi: string;
  vidSuburbAerial: string;
  vidCockpit1: string;
  vidCockpit2: string;
  vidCockpit3: string;
  vidRunwayTakeoff: string;
  vidSkyClimb: string;
  imgStreetCessna: string;
  imgHangarGarageClean: string;
  imgAerialRunway: string;
  imgCockpitCommute: string;
  imgSkyTakeoff: string;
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

async function prepareAirparkAssets(workDir: string): Promise<AirparkAssets> {
  const airparkCache = path.resolve(process.cwd(), '.work', 'real_media_airpark');
  const sharedCache = path.resolve(process.cwd(), '.work', 'real_media');
  await fs.mkdir(airparkCache, { recursive: true });
  await fs.mkdir(sharedCache, { recursive: true });

  const [
    rawClockTick1048,
    rawClockTick1045,
    rawCountdown916,
    rawPlane1577,
    rawPlane1585,
    rawWhooshFast,
    rawWhooshDeep,
    rawImpactBig,
    rawTechSlide,
    rawTechSelect,
    musicMysteryBed,
    vidSmallPlaneTaxi,
    vidSuburbAerial,
    vidCockpit1,
    vidCockpit2,
    vidCockpit3,
    vidRunwayTakeoff,
    vidSkyClimb,
  ] = await Promise.all([
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/1048/1048-preview.mp3', path.join(airparkCache, 'sfx_tick_1048.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/1045/1045-preview.mp3', path.join(airparkCache, 'sfx_tick_1045.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/916/916-preview.mp3', path.join(airparkCache, 'sfx_cnt_916.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/1577/1577-preview.mp3', path.join(airparkCache, 'sfx_plane_1577.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/1585/1585-preview.mp3', path.join(airparkCache, 'sfx_plane_1585.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/1492/1492-preview.mp3', path.join(sharedCache, 'sfx_whoosh_fast.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/1143/1143-preview.mp3', path.join(sharedCache, 'sfx_whoosh_deep.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/788/788-preview.mp3', path.join(sharedCache, 'sfx_impact_big.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/3120/3120-preview.mp3', path.join(sharedCache, 'sfx_tech_slide.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/3124/3124-preview.mp3', path.join(sharedCache, 'sfx_tech_select.mp3')),
    fetchToCache('https://assets.mixkit.co/music/1183/1183.mp3', path.join(airparkCache, 'mus_1183.mp3')),
    fetchToCache('https://assets.mixkit.co/videos/6737/6737-720.mp4', path.join(airparkCache, 'vid_small_6737.mp4')),
    fetchToCache('https://assets.mixkit.co/videos/48394/48394-720.mp4', path.join(airparkCache, 'vid_suburb_1.mp4')),
    fetchToCache('https://assets.mixkit.co/videos/6753/6753-720.mp4', path.join(airparkCache, 'vid_cockpit_1.mp4')),
    fetchToCache('https://assets.mixkit.co/videos/6758/6758-720.mp4', path.join(airparkCache, 'vid_cockpit_2.mp4')),
    fetchToCache('https://assets.mixkit.co/videos/6770/6770-720.mp4', path.join(airparkCache, 'vid_cockpit_3.mp4')),
    fetchToCache('https://assets.mixkit.co/videos/27988/27988-720.mp4', path.join(airparkCache, 'vid_runway_1.mp4')),
    fetchToCache('https://assets.mixkit.co/videos/28000/28000-720.mp4', path.join(airparkCache, 'vid_airplane_1.mp4')),
  ]);

  const [
    sfxClockTickSlow,
    sfxClockTickFast,
    sfxCountdownBeep,
    sfxPropellerFlyby,
    sfxPropellerRev,
    sfxWhooshFast,
    sfxWhooshDeep,
    sfxImpactBig,
    sfxTechSlide,
    sfxTechSelect,
  ] = await Promise.all([
    trimAndNormalizeSfx(rawClockTick1048, path.join(workDir, 'sfx_tick_slow.wav'), 0.0, 4.0, 'volume=1.05'),
    trimAndNormalizeSfx(rawClockTick1045, path.join(workDir, 'sfx_tick_fast.wav'), 0.0, 3.0, 'volume=1.05'),
    trimAndNormalizeSfx(rawCountdown916, path.join(workDir, 'sfx_cnt_beep.wav'), 0.0, 2.2, 'volume=0.80'),
    trimAndNormalizeSfx(rawPlane1577, path.join(workDir, 'sfx_prop_flyby.wav'), 0.3, 3.2, 'volume=0.85'),
    trimAndNormalizeSfx(rawPlane1585, path.join(workDir, 'sfx_prop_rev.wav'), 0.0, 1.12, 'volume=1.05'),
    trimAndNormalizeSfx(rawWhooshFast, path.join(workDir, 'sfx_whoosh_fast.wav'), 0.48, 0.85, 'volume=1.00'),
    trimAndNormalizeSfx(rawWhooshDeep, path.join(workDir, 'sfx_whoosh_deep.wav'), 0.22, 1.25, 'volume=1.00'),
    trimAndNormalizeSfx(rawImpactBig, path.join(workDir, 'sfx_impact_big.wav'), 1.12, 1.8, 'volume=1.00'),
    trimAndNormalizeSfx(rawTechSlide, path.join(workDir, 'sfx_tech_slide.wav'), 0.0, 1.25, 'volume=1.65'),
    trimAndNormalizeSfx(rawTechSelect, path.join(workDir, 'sfx_tech_select.wav'), 0.0, 0.52, 'volume=1.30'),
  ]);

  const imgDir = path.resolve(process.cwd(), 'src/assets/images');
  const findImg = async (prefix: string) => {
    const files = await fs.readdir(imgDir);
    const match = files.find((f) => f.startsWith(prefix));
    if (!match) throw new Error(`Missing cinema plate ${prefix}`);
    return path.join(imgDir, match);
  };

  const [imgStreetCessna, rawHangarTriptych, imgAerialRunway, imgCockpitCommute, imgSkyTakeoff] = await Promise.all([
    findImg('cameron_airpark_street_'),
    findImg('airplane_hangar_garage_'),
    findImg('airpark_aerial_runway_'),
    findImg('pilot_cockpit_commute_'),
    findImg('sky_commute_takeoff_'),
  ]);

  // Ensure crisp divider-free center hangar garage crop (cache for speed)
  const imgHangarGarageClean = path.join(airparkCache, 'hangar_clean.jpg');
  if (!fsSync.existsSync(imgHangarGarageClean) || fsSync.statSync(imgHangarGarageClean).size < 10_000) {
    await runCmd('ffmpeg', [
      '-y',
      '-i',
      rawHangarTriptych,
      '-vf',
      'crop=iw:ih*0.30:0:ih*0.35,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920',
      '-q:v',
      '2',
      imgHangarGarageClean,
    ]);
  }

  return {
    sfxClockTickSlow,
    sfxClockTickFast,
    sfxCountdownBeep,
    sfxPropellerFlyby,
    sfxPropellerRev,
    sfxWhooshFast,
    sfxWhooshDeep,
    sfxImpactBig,
    sfxTechSlide,
    sfxTechSelect,
    musicMysteryBed,
    rawClockTick1048,
    rawClockTick1045,
    vidSmallPlaneTaxi,
    vidSuburbAerial,
    vidCockpit1,
    vidCockpit2,
    vidCockpit3,
    vidRunwayTakeoff,
    vidSkyClimb,
    imgStreetCessna,
    imgHangarGarageClean,
    imgAerialRunway,
    imgCockpitCommute,
    imgSkyTakeoff,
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

/**
 * Builds the unmistakable Indian-Facts Countdown BGM bed:
 * - Fast Mixkit game-show/countdown tension groove (1183), notched in vocal band
 * - Crisp double-tick stopwatch rhythm (1045) cutting clearly through at 120-150 BPM
 * - Tight synthesized sub-bass suspense pulse (73Hz / 146Hz) at 120 BPM
 */
async function buildIndianCountdownMusicBed(params: {
  countdownGrooveMp3: string;
  doubleTickMp3: string;
  totalSec: number;
  outWav: string;
}): Promise<void> {
  const durStr = (params.totalSec + 0.4).toFixed(2);
  const fadeOutSt = Math.max(1, params.totalSec - 1.4).toFixed(2);
  const filter = [
    // Urgent countdown groove notched cleanly out of 1.2kHz-3kHz vocal zone
    `[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.68,equalizer=f=1900:width_type=h:width=1500:g=-5.0[groove]`,
    // Iconic crisp Indian-Facts ticking clock countdown transient (brightened around 3.6kHz)
    `[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,highpass=f=850,equalizer=f=3600:width_type=h:width=1600:g=5.5,volume=1.65[ticks]`,
    // 120 BPM punchy sub-bass countdown heartbeat pulse (every 0.5s beat)
    `[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,lowpass=f=180,volume=0.45[sub]`,
    `[groove][ticks][sub]amix=inputs=3:duration=first:normalize=0,afade=t=in:st=0:d=0.25,afade=t=out:st=${fadeOutSt}:d=1.4[outa]`,
  ].join(';');

  await runCmd('ffmpeg', [
    '-y',
    '-stream_loop',
    '-1',
    '-ss',
    '2.0',
    '-i',
    params.countdownGrooveMp3,
    '-stream_loop',
    '-1',
    '-i',
    params.doubleTickMp3,
    '-f',
    'lavfi',
    '-i',
    `aevalsrc='0.65*sin(2*PI*65*t)*exp(-14*mod(t,0.5))':s=44100:d=${durStr}`,
    '-t',
    durStr,
    '-filter_complex',
    filter,
    '-map',
    '[outa]',
    '-ar',
    '44100',
    '-ac',
    '2',
    '-c:a',
    'pcm_s16le',
    params.outWav,
  ]);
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

export async function produceAirparkShort(params: {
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
      text: 'Ruko! Kya aap jaante hain ek aisa gaon bhi hai jahan subah log gaadi nahi, apna jahaz nikal kar daftar jaate hain?',
    },
    {
      id: 'california',
      text: 'California ke Cameron Airpark mein har ghar ke saath apna private airplane hangar hota hai!',
    },
    {
      id: 'roads',
      text: 'Yahan ki sadkein poori sau foot chauri hain, taake cars aur planes saath mein taxi kar sakein!',
    },
    {
      id: 'signs',
      text: 'Yahan ke street signs bhi chhote hain taake jahaz ke wings unse kabhi na takrayein!',
    },
    {
      id: 'commute',
      text: 'Subah hote hi log garage se plane nikalte hain aur sadak se seedha runway par fly karte hain!',
    },
    {
      id: 'freedom',
      text: 'Na traffic jam ka darr, na red light — ghar se seedha aasman ka safar!',
    },
    {
      id: 'finale_cta',
      text: 'Agar aapke mohalle mein bhi runway hota toh aap car lete ya apna jahaz? Comment mein batayein aur Mr Meer Official subscribe karein!',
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
      targetDurationLabel: '44–54s',
      routeEndpoint: '/api/render-airpark-short',
      status,
      progress,
      stage,
      completedSteps: [...completedSteps],
      nextStep,
      beatCount: beatsInput.length,
      completedBeats: [...completedBeats],
      workDir,
      seoPack: AIRPARK_SEO_PACK,
      ...extra,
      updatedAt: new Date().toISOString(),
    });
  };

  await pushCheckpoint('running', 6, 'Real Assets', 'Download Mixkit airplane/cockpit/runway/neighborhood HD clips & ticking countdown cues');
  updateJob(6, 'Real Assets', 'Downloading 7 real HD Mixkit aviation/neighborhood clips & Indian-countdown ticking SFX...');
  const assets = await prepareAirparkAssets(workDir);
  completedSteps.push('real_assets_ready');

  updateJob(14, 'Documentary Voice', 'Synthesizing energetic Puck male voiceover via Gemini TTS...');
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
    await pushCheckpoint(
      'running',
      16 + i * 3,
      'Documentary Voice',
      i + 1 < beatsInput.length ? `Synthesize Beat ${i + 2}/${beatsInput.length}` : 'Extract real aviation cuts'
    );
    updateJob(16 + i * 3, 'Documentary Voice', `Beat ${i + 1}/7 Puck voice ready (${d.toFixed(2)}s)`);
  }
  completedSteps.push('voice_beats_ready');

  // Natural topic-fitted pacing (~46–54s total) without ever rushing or cutting off the CTA
  const rawSum = rawDurs.reduce((a, b) => a + b, 0);
  const gapSec = 0.22;
  const targetMaxVoice = 51.0;
  const targetMinVoice = 42.5;
  let tempo = 1.04;
  if (rawSum > targetMaxVoice) {
    tempo = Math.min(1.30, rawSum / targetMaxVoice);
  } else if (rawSum < targetMinVoice) {
    tempo = Math.max(0.90, rawSum / targetMinVoice);
  }

  const beatTimings: AirparkBeatTiming[] = [];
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
  const contentDurationSec = Math.max(43.5, Math.min(56.5, cursor + 0.16));
  const totalDurationSec = contentDurationSec + endThumbDur;
  const thumbnailStartSec = contentDurationSec;

  const b0 = beatTimings[0];
  const b1 = beatTimings[1];
  const b2 = beatTimings[2];
  const b3 = beatTimings[3];
  const b4 = beatTimings[4];
  const b5 = beatTimings[5];
  const b6 = beatTimings[6];

  const hookRevealSec = b0.startSec + (b0.endSec - b0.startSec) * 0.45;
  const hangarRevealSec = b1.startSec + (b1.endSec - b1.startSec) * 0.42;
  const streetPlateSec = b2.startSec + (b2.endSec - b2.startSec) * 0.36;
  const signsPlateSec = b3.startSec + (b3.endSec - b3.startSec) * 0.44;
  const cockpitPlateSec = b4.startSec + (b4.endSec - b4.startSec) * 0.40;
  const runwayCutSec = b4.startSec + (b4.endSec - b4.startSec) * 0.72;
  const freedomPlateSec = b5.startSec + (b5.endSec - b5.startSec) * 0.46;

  updateJob(40, 'Real Video Cuts', 'Extracting 7 real HD Mixkit airplane, cockpit, runway & neighborhood video clips at 24fps...');
  const seqRoot = path.join(workDir, 'seq');
  const [cntTaxi, cntSuburb, cntCockpit1, cntCockpit2, cntRunway, cntSkyClimb, cntCockpit3] = await Promise.all([
    extractVideoCutFrames(
      assets.vidSmallPlaneTaxi,
      path.join(seqRoot, 'taxi'),
      1.0,
      Math.max(1.5, hookRevealSec + 0.15),
      FPS,
      ',eq=contrast=1.10:saturation=1.08:brightness=-0.02'
    ),
    extractVideoCutFrames(
      assets.vidSuburbAerial,
      path.join(seqRoot, 'suburb'),
      1.0,
      Math.max(1.5, hangarRevealSec - b1.startSec + 0.15),
      FPS,
      ',eq=contrast=1.10:saturation=1.10:brightness=-0.02'
    ),
    extractVideoCutFrames(
      assets.vidCockpit1,
      path.join(seqRoot, 'cockpit1'),
      1.2,
      Math.max(1.5, streetPlateSec - b2.startSec + 0.15),
      FPS,
      ',eq=contrast=1.12:saturation=1.06:brightness=-0.03'
    ),
    extractVideoCutFrames(
      assets.vidCockpit2,
      path.join(seqRoot, 'cockpit2'),
      1.0,
      Math.max(1.5, signsPlateSec - b3.startSec + 0.15),
      FPS,
      ',eq=contrast=1.12:saturation=1.08:brightness=-0.02'
    ),
    extractVideoCutFrames(
      assets.vidRunwayTakeoff,
      path.join(seqRoot, 'runway'),
      0.5,
      Math.max(1.5, b5.startSec - runwayCutSec + 0.15),
      FPS,
      ',eq=contrast=1.12:saturation=1.12:brightness=-0.02'
    ),
    extractVideoCutFrames(
      assets.vidSkyClimb,
      path.join(seqRoot, 'skyclimb'),
      1.0,
      Math.max(1.5, freedomPlateSec - b5.startSec + 0.15),
      FPS,
      ',eq=contrast=1.10:saturation=1.12:brightness=-0.02'
    ),
    extractVideoCutFrames(
      assets.vidCockpit3,
      path.join(seqRoot, 'cockpit3'),
      1.0,
      Math.max(1.5, b6.startSec - freedomPlateSec + 0.15),
      FPS,
      ',eq=contrast=1.10:saturation=1.08:brightness=-0.03'
    ),
  ]);

  const cuts: AirparkCutWindow[] = [
    {
      id: 'cut1_real_taxi_plane',
      startSec: 0,
      endSec: hookRevealSec,
      kind: 'video_seq',
      assetBase: '/seq/taxi',
      frameCount: cntTaxi,
      fps: FPS,
      motion: 'push_in',
    },
    {
      id: 'cut2_airpark_aerial_plate',
      startSec: hookRevealSec,
      endSec: b1.startSec,
      kind: 'image',
      assetBase: '/img/aerial_runway.jpg',
      motion: 'impact_crack',
    },
    {
      id: 'cut3_real_suburb_aerial',
      startSec: b1.startSec,
      endSec: hangarRevealSec,
      kind: 'video_seq',
      assetBase: '/seq/suburb',
      frameCount: cntSuburb,
      fps: FPS,
      motion: 'pull_out',
    },
    {
      id: 'cut4_hangar_garage_plate',
      startSec: hangarRevealSec,
      endSec: b2.startSec,
      kind: 'image',
      assetBase: '/img/hangar_clean.jpg',
      motion: 'push_in',
    },
    {
      id: 'cut5_real_cockpit_runway',
      startSec: b2.startSec,
      endSec: streetPlateSec,
      kind: 'video_seq',
      assetBase: '/seq/cockpit1',
      frameCount: cntCockpit1,
      fps: FPS,
      motion: 'push_in',
    },
    {
      id: 'cut5_cameron_street_cessna',
      startSec: streetPlateSec,
      endSec: b3.startSec,
      kind: 'image',
      assetBase: '/img/street_cessna.jpg',
      motion: 'cruise_glide',
    },
    {
      id: 'cut6_real_cockpit_cruise',
      startSec: b3.startSec,
      endSec: signsPlateSec,
      kind: 'video_seq',
      assetBase: '/seq/cockpit2',
      frameCount: cntCockpit2,
      fps: FPS,
      motion: 'pull_out',
    },
    {
      id: 'cut7_low_signs_scan',
      startSec: signsPlateSec,
      endSec: b4.startSec,
      kind: 'image',
      assetBase: '/img/street_cessna.jpg',
      motion: 'radar_scan',
    },
    {
      id: 'cut8_cockpit_commute_plate',
      startSec: b4.startSec,
      endSec: runwayCutSec,
      kind: 'image',
      assetBase: '/img/cockpit_commute.jpg',
      motion: 'cruise_glide',
    },
    {
      id: 'cut9_real_runway_takeoff',
      startSec: runwayCutSec,
      endSec: b5.startSec,
      kind: 'video_seq',
      assetBase: '/seq/runway',
      frameCount: cntRunway,
      fps: FPS,
      motion: 'push_in',
    },
    {
      id: 'cut10_real_sky_climb',
      startSec: b5.startSec,
      endSec: freedomPlateSec,
      kind: 'video_seq',
      assetBase: '/seq/skyclimb',
      frameCount: cntSkyClimb,
      fps: FPS,
      motion: 'pull_out',
    },
    {
      id: 'cut11_real_cockpit_city',
      startSec: freedomPlateSec,
      endSec: b6.startSec,
      kind: 'video_seq',
      assetBase: '/seq/cockpit3',
      frameCount: cntCockpit3,
      fps: FPS,
      motion: 'push_in',
    },
    {
      id: 'cut12_finale_sky_cta',
      startSec: b6.startSec,
      endSec: totalDurationSec,
      kind: 'image',
      assetBase: '/img/sky_takeoff.jpg',
      motion: 'safe_glow',
    },
  ];

  const timelineCfg: AirparkTimelineConfig = {
    totalDurationSec,
    thumbnailStartSec,
    hookRevealSec,
    hangarRevealSec,
    streetPlateSec,
    signsPlateSec,
    cockpitPlateSec,
    runwayCutSec,
    freedomPlateSec,
    beats: beatTimings,
    cuts,
    channelName: MR_MEER_LOCKED_SPEC.channelUpper,
    channelHandle: MR_MEER_LOCKED_SPEC.channelHandle,
  };

  updateJob(
    50,
    'Indian Countdown Mix',
    'Building Indian-Facts ticking countdown suspense BGM + propeller/cockpit Foley with dual voice-priority ducking...'
  );
  const voiceInputs = beatTimings.map((bt, idx) => ({
    path: normWavs[idx],
    startSec: bt.startSec,
    gain: 1.55,
  }));

  const sfxInputs: Array<{ path: string; startSec: number; gain: number }> = [
    { path: assets.sfxPropellerRev, startSec: 0.04, gain: 0.85 },
    { path: assets.sfxImpactBig, startSec: hookRevealSec, gain: 0.78 },
    { path: assets.sfxWhooshFast, startSec: Math.max(0, b1.startSec - 0.14), gain: 0.65 },
    { path: assets.sfxTechSlide, startSec: hangarRevealSec, gain: 0.78 },
    { path: assets.sfxWhooshFast, startSec: Math.max(0, b2.startSec - 0.14), gain: 0.65 },
    { path: assets.sfxPropellerFlyby, startSec: streetPlateSec, gain: 0.68 },
    { path: assets.sfxTechSlide, startSec: signsPlateSec, gain: 0.78 },
    { path: assets.sfxWhooshDeep, startSec: Math.max(0, b4.startSec - 0.14), gain: 0.78 },
    { path: assets.sfxPropellerRev, startSec: runwayCutSec, gain: 0.85 },
    { path: assets.sfxWhooshFast, startSec: Math.max(0, b5.startSec - 0.14), gain: 0.68 },
    { path: assets.sfxPropellerFlyby, startSec: b5.startSec + 0.12, gain: 0.65 },
    { path: assets.sfxWhooshDeep, startSec: Math.max(0, b6.startSec - 0.14), gain: 0.72 },
    { path: assets.sfxCountdownBeep, startSec: b6.startSec + 0.08, gain: 0.62 },
    { path: assets.sfxTechSelect, startSec: b6.startSec + 0.36, gain: 0.80 },
  ];

  const voiceTrackWav = path.join(workDir, 'voice_track.wav');
  const sfxTrackWav = path.join(workDir, 'sfx_track.wav');
  const musicWav = path.join(workDir, 'bg_music.wav');
  const mixedAudioWav = path.join(workDir, 'final_mixed_audio.wav');

  await Promise.all([
    mixTimedTracks(voiceInputs, totalDurationSec, voiceTrackWav),
    mixTimedTracks(sfxInputs, totalDurationSec, sfxTrackWav),
    buildIndianCountdownMusicBed({
      countdownGrooveMp3: assets.musicMysteryBed,
      doubleTickMp3: assets.rawClockTick1045,
      totalSec: totalDurationSec,
      outWav: musicWav,
    }),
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

  updateJob(56, 'Cinema Motion Render', 'Rendering 1080x1920 Mr Meer Official Cameron Airpark Short with 7 real aviation cuts...');
  const stageHtml = buildAirparkStageHtml(timelineCfg);
  const assetSrv = await startStageAssetServer(stageHtml, seqRoot, {
    '/img/street_cessna.jpg': assets.imgStreetCessna,
    '/img/hangar_clean.jpg': assets.imgHangarGarageClean,
    '/img/aerial_runway.jpg': assets.imgAerialRunway,
    '/img/cockpit_commute.jpg': assets.imgCockpitCommute,
    '/img/sky_takeoff.jpg': assets.imgSkyTakeoff,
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
    bgImagePath: assets.imgStreetCessna,
    topLine: 'GAON JAHAN HAR GHAR',
    highlightLine: 'APNA JAHAZ HAI?!',
    bottomHook: '100 FT WIDE TAXIWAY ROADS!',
    accentHex: '#FACC15',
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
    `Rendered ${probe.durationSec.toFixed(1)}s 1080x1920 H.264 + AAC Short (Mr Meer Official + Indian Countdown BGM + Puck Male Voice + Clean Captions + Motion Graphics + Portrait Thumbnail).`
  );
  return {
    videoUrl: `/outputs/${finalFilename}`,
    thumbnailUrl: `/outputs/${thumbFilename}`,
    downloadName: finalFilename,
    probe,
  };
}
