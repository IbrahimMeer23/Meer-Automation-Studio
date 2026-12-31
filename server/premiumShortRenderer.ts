import { spawn } from 'node:child_process';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';
import { synthesizeVoiceWav } from './gemini.ts';
import { probeMedia, renderPortraitThumbnailJpg, runCmd } from './media.ts';
import { MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import {
  buildKnuckleShortStageHtml,
  type ShortBeatTiming,
  type ShortCutWindow,
  type ShortTimelineConfig,
} from './shortSceneHtml.ts';
import type { ProductionJob } from './types.ts';

interface RealAssetManifest {
  sfxKnuckle: string;
  sfxSnap: string;
  sfxWhooshFast: string;
  sfxWhooshDeep: string;
  sfxImpactBig: string;
  sfxHeartbeat: string;
  sfxBubblePop: string;
  sfxHardPop: string;
  sfxTechSlide: string;
  sfxTechSelect: string;
  musicTrack: string;
  vidHand: string;
  vidDoctor: string;
  vidXray: string;
  imgHookJoint: string;
  imgDoctorExp: string;
  imgXrayHands: string;
  imgMriBubble: string;
  imgHealthyHand: string;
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
    `afade=t=out:st=${Math.max(0.05, durSec - 0.08).toFixed(3)}:d=0.08`,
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

async function prepareRealMediaAssets(workDir: string): Promise<RealAssetManifest> {
  const mediaCache = path.resolve(process.cwd(), '.work', 'real_media');
  await fs.mkdir(mediaCache, { recursive: true });

  const [
    rawKnuckle,
    rawSnap,
    rawWhooshFast,
    rawWhooshDeep,
    rawImpactBig,
    rawHeartbeat,
    rawBubblePop,
    rawHardPop,
    rawTechSlide,
    rawTechSelect,
    rawMusic,
    vidHand,
    vidDoctor,
    vidXray,
  ] = await Promise.all([
    fetchToCache('https://upload.wikimedia.org/wikipedia/commons/a/a8/Knuckle_crack.ogg', path.join(mediaCache, 'sfx_knuckle_real.ogg')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/2182/2182-preview.mp3', path.join(mediaCache, 'sfx_wood_snap.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/1492/1492-preview.mp3', path.join(mediaCache, 'sfx_whoosh_fast.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/1143/1143-preview.mp3', path.join(mediaCache, 'sfx_whoosh_deep.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/788/788-preview.mp3', path.join(mediaCache, 'sfx_impact_big.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/498/498-preview.mp3', path.join(mediaCache, 'sfx_heartbeat.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/2357/2357-preview.mp3', path.join(mediaCache, 'sfx_pop_bubble.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/2364/2364-preview.mp3', path.join(mediaCache, 'sfx_pop_hard.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/3120/3120-preview.mp3', path.join(mediaCache, 'sfx_tech_slide.mp3')),
    fetchToCache('https://assets.mixkit.co/active_storage/sfx/3124/3124-preview.mp3', path.join(mediaCache, 'sfx_tech_select.mp3')),
    fetchToCache('https://assets.mixkit.co/music/188/188.mp3', path.join(mediaCache, 'music_echoes_188.mp3')),
    fetchToCache('https://assets.mixkit.co/videos/46762/46762-720.mp4', path.join(mediaCache, 'vid_hand_46762.mp4')),
    fetchToCache('https://assets.mixkit.co/videos/17469/17469-720.mp4', path.join(mediaCache, 'vid_doctor_17469.mp4')),
    fetchToCache('https://assets.mixkit.co/videos/46056/46056-720.mp4', path.join(mediaCache, 'vid_xray_46056.mp4')),
  ]);

  const [
    sfxKnuckle,
    sfxSnap,
    sfxWhooshFast,
    sfxWhooshDeep,
    sfxImpactBig,
    sfxHeartbeat,
    sfxBubblePop,
    sfxHardPop,
    sfxTechSlide,
    sfxTechSelect,
  ] = await Promise.all([
    trimAndNormalizeSfx(rawKnuckle, path.join(workDir, 'sfx_knuckle.wav'), 2.08, 0.45, 'highpass=f=120,volume=2.2'),
    trimAndNormalizeSfx(rawSnap, path.join(workDir, 'sfx_snap.wav'), 0.03, 0.32, 'volume=0.85'),
    trimAndNormalizeSfx(rawWhooshFast, path.join(workDir, 'sfx_whoosh_fast.wav'), 0.48, 0.85, 'volume=1.1'),
    trimAndNormalizeSfx(rawWhooshDeep, path.join(workDir, 'sfx_whoosh_deep.wav'), 0.22, 1.25, 'volume=1.05'),
    trimAndNormalizeSfx(rawImpactBig, path.join(workDir, 'sfx_impact_big.wav'), 1.12, 1.9, 'volume=1.1'),
    trimAndNormalizeSfx(rawHeartbeat, path.join(workDir, 'sfx_heartbeat.wav'), 0.05, 1.8, 'volume=0.95'),
    trimAndNormalizeSfx(rawBubblePop, path.join(workDir, 'sfx_bubble_pop.wav'), 0.0, 0.41, 'volume=1.35'),
    trimAndNormalizeSfx(rawHardPop, path.join(workDir, 'sfx_hard_pop.wav'), 0.0, 0.45, 'volume=1.0'),
    trimAndNormalizeSfx(rawTechSlide, path.join(workDir, 'sfx_tech_slide.wav'), 0.0, 1.35, 'volume=2.4'),
    trimAndNormalizeSfx(rawTechSelect, path.join(workDir, 'sfx_tech_select.wav'), 0.0, 0.52, 'volume=1.4'),
  ]);

  const imgDir = path.resolve(process.cwd(), 'src/assets/images');
  const findImg = async (prefix: string) => {
    const files = await fs.readdir(imgDir);
    const match = files.find((f) => f.startsWith(prefix));
    if (!match) throw new Error(`Missing cinema image asset ${prefix}`);
    return path.join(imgDir, match);
  };

  const [imgHookJoint, imgDoctorExp, imgXrayHands, imgMriBubble, imgHealthyHand] = await Promise.all([
    findImg('knuckle_hook_joint_'),
    findImg('doctor_hands_experiment_'),
    findImg('xray_hands_scan_'),
    findImg('mri_gas_bubble_'),
    findImg('healthy_hand_shield_'),
  ]);

  return {
    sfxKnuckle,
    sfxSnap,
    sfxWhooshFast,
    sfxWhooshDeep,
    sfxImpactBig,
    sfxHeartbeat,
    sfxBubblePop,
    sfxHardPop,
    sfxTechSlide,
    sfxTechSelect,
    musicTrack: rawMusic,
    vidHand,
    vidDoctor,
    vidXray,
    imgHookJoint,
    imgDoctorExp,
    imgXrayHands,
    imgMriBubble,
    imgHealthyHand,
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
  await runCmd('ffmpeg', args, 120000);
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

export async function produceKnuckleArthritisShort(params: {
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
      text: 'Ruko! Roz ungliyan chatkhate ho? Toh yeh suno!',
    },
    {
      id: 'question',
      text: 'Kya is se sach mein arthritis hota hai?',
    },
    {
      id: 'experiment',
      text: 'Ek doctor ne saath saal sirf baayein haath ki ungliyan chatkhayin!',
    },
    {
      id: 'science',
      text: 'Nateeja? Zero arthritis! MRI ne dikhaya woh aawaz sirf gas bubble ki hai!',
    },
    {
      id: 'finale',
      text: 'Ungliyan bilkul safe hain! Mazeed sachai ke liye Mr Meer Official subscribe karein!',
    },
  ];

  updateJob(8, 'Real Assets', 'Preparing real human knuckle crack Foley, Mixkit cinema SFX, music & HD footage...');
  const assets = await prepareRealMediaAssets(workDir);

  updateJob(16, 'Documentary Voice', 'Synthesizing heavy baritone Charon documentary voiceover via Gemini TTS...');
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
    updateJob(18 + i * 4, 'Documentary Voice', `Beat ${i + 1}/5 voice synthesized (${d.toFixed(2)}s)`);
  }

  // Keep total video strictly 22-29.8s so 100% of every beat (including closing Subscribe CTA) completes cleanly
  const rawSum = rawDurs.reduce((a, b) => a + b, 0);
  const gapSec = 0.18;
  const targetMaxVoice = 26.8;
  const tempo = rawSum > targetMaxVoice ? Math.min(1.42, rawSum / targetMaxVoice) : rawSum < 19.5 ? 0.96 : 1.05;

  const beatTimings: ShortBeatTiming[] = [];
  const normWavs: string[] = [];
  let cursor = 0.14;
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
  const contentDurationSec = Math.max(21.5, Math.min(29.8, cursor + 0.12));
  const totalDurationSec = contentDurationSec + endThumbDur;
  const thumbnailStartSec = contentDurationSec;

  const bHook = beatTimings[0];
  const bQ = beatTimings[1];
  const bExp = beatTimings[2];
  const bSci = beatTimings[3];
  const bFin = beatTimings[4];

  const bSciDur = bSci.endSec - bSci.startSec;
  const bExpDur = bExp.endSec - bExp.startSec;
  const crackSec = bQ.startSec + 0.22;
  const docLiveStartSec = bExp.startSec + bExpDur * 0.50;
  const xraySweepStartSec = bSci.startSec + 1.55;
  const mriZoomStartSec = bSci.startSec + Math.max(3.3, bSciDur * 0.42);
  const bubblePopSec = mriZoomStartSec + (bSci.endSec - mriZoomStartSec) * 0.42;

  updateJob(42, 'Video Prep', 'Extracting vertical HD live-action footage frames for hybrid cinema cuts...');
  const seqRoot = path.join(workDir, 'seq');
  const [cntHand, cntDoc, cntXray] = await Promise.all([
    extractVideoCutFrames(
      assets.vidHand,
      path.join(seqRoot, 'hand'),
      1.2,
      Math.max(1.2, crackSec + 0.1),
      FPS,
      ',eq=contrast=1.12:saturation=0.9:brightness=-0.06'
    ),
    extractVideoCutFrames(
      assets.vidDoctor,
      path.join(seqRoot, 'doctor'),
      1.0,
      Math.max(1.2, bSci.startSec - docLiveStartSec + 0.1),
      FPS,
      ',eq=contrast=1.08:saturation=0.88:brightness=-0.05'
    ),
    extractVideoCutFrames(
      assets.vidXray,
      path.join(seqRoot, 'xray'),
      1.0,
      Math.max(1.2, xraySweepStartSec - bSci.startSec + 0.1),
      FPS,
      ',eq=contrast=1.10:saturation=0.92:brightness=-0.04'
    ),
  ]);

  const cuts: ShortCutWindow[] = [
    {
      id: 'cut1_hand_intro',
      startSec: 0,
      endSec: crackSec,
      kind: 'video_seq',
      assetBase: '/seq/hand',
      frameCount: cntHand,
      fps: FPS,
      motion: 'push_in',
    },
    {
      id: 'cut2_knuckle_macro',
      startSec: crackSec,
      endSec: bExp.startSec,
      kind: 'image',
      assetBase: '/img/hook_joint.jpg',
      motion: 'impact_crack',
    },
    {
      id: 'cut3_doctor_exp',
      startSec: bExp.startSec,
      endSec: docLiveStartSec,
      kind: 'image',
      assetBase: '/img/doctor_exp.jpg',
      motion: 'push_in',
    },
    {
      id: 'cut4_doctor_live',
      startSec: docLiveStartSec,
      endSec: bSci.startSec,
      kind: 'video_seq',
      assetBase: '/seq/doctor',
      frameCount: cntDoc,
      fps: FPS,
      motion: 'pull_out',
    },
    {
      id: 'cut5_xray_doctor',
      startSec: bSci.startSec,
      endSec: xraySweepStartSec,
      kind: 'video_seq',
      assetBase: '/seq/xray',
      frameCount: cntXray,
      fps: FPS,
      motion: 'push_in',
    },
    {
      id: 'cut6_xray_hands',
      startSec: xraySweepStartSec,
      endSec: mriZoomStartSec,
      kind: 'image',
      assetBase: '/img/xray_hands.jpg',
      motion: 'xray_scan',
    },
    {
      id: 'cut7_mri_bubble',
      startSec: mriZoomStartSec,
      endSec: bFin.startSec,
      kind: 'image',
      assetBase: '/img/mri_bubble.jpg',
      motion: 'mri_zoom',
    },
    {
      id: 'cut8_healthy_hand',
      startSec: bFin.startSec,
      endSec: totalDurationSec,
      kind: 'image',
      assetBase: '/img/healthy_hand.jpg',
      motion: 'safe_glow',
    },
  ];

  const timelineCfg: ShortTimelineConfig = {
    totalDurationSec,
    thumbnailStartSec,
    crackSec,
    bubblePopSec,
    xraySweepStartSec,
    mriZoomStartSec,
    beats: beatTimings,
    cuts,
    channelName: MR_MEER_LOCKED_SPEC.channelUpper,
    channelHandle: MR_MEER_LOCKED_SPEC.channelHandle,
  };

  updateJob(50, 'Studio Sound Mix', 'Mixing real human knuckle crack Foley, Mixkit cinema hits & auto-ducked music...');
  const voiceInputs = beatTimings.map((bt, idx) => ({
    path: normWavs[idx],
    startSec: bt.startSec,
    gain: 1.55,
  }));

  const sfxInputs: Array<{ path: string; startSec: number; gain: number }> = [
    { path: assets.sfxWhooshFast, startSec: 0.02, gain: 0.68 },
    { path: assets.sfxHeartbeat, startSec: bHook.startSec + 0.1, gain: 0.52 },
    { path: assets.sfxKnuckle, startSec: Math.max(0, crackSec - 0.04), gain: 1.48 },
    { path: assets.sfxSnap, startSec: Math.max(0, crackSec - 0.01), gain: 0.55 },
    { path: assets.sfxImpactBig, startSec: crackSec, gain: 0.72 },
    { path: assets.sfxWhooshFast, startSec: Math.max(0, bExp.startSec - 0.16), gain: 0.72 },
    { path: assets.sfxWhooshFast, startSec: Math.max(0, docLiveStartSec - 0.14), gain: 0.58 },
    { path: assets.sfxKnuckle, startSec: docLiveStartSec + 0.42, gain: 0.72 },
    { path: assets.sfxKnuckle, startSec: docLiveStartSec + 1.48, gain: 0.68 },
    { path: assets.sfxWhooshDeep, startSec: Math.max(0, bSci.startSec - 0.18), gain: 0.72 },
    { path: assets.sfxTechSlide, startSec: xraySweepStartSec, gain: 0.85 },
    { path: assets.sfxTechSelect, startSec: xraySweepStartSec + 0.62, gain: 0.65 },
    { path: assets.sfxWhooshDeep, startSec: Math.max(0, mriZoomStartSec - 0.15), gain: 0.75 },
    { path: assets.sfxBubblePop, startSec: bubblePopSec, gain: 1.35 },
    { path: assets.sfxHardPop, startSec: bubblePopSec + 0.02, gain: 0.55 },
    { path: assets.sfxImpactBig, startSec: bubblePopSec, gain: 0.62 },
    { path: assets.sfxWhooshFast, startSec: Math.max(0, bFin.startSec - 0.14), gain: 0.72 },
    { path: assets.sfxTechSelect, startSec: bFin.startSec + 0.14, gain: 0.78 },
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
      '-ss',
      '16.0',
      '-t',
      (totalDurationSec + 0.4).toFixed(2),
      '-i',
      assets.musicTrack,
      '-af',
      `afade=t=in:st=0:d=0.45,afade=t=out:st=${Math.max(1, totalDurationSec - 1.2).toFixed(2)}:d=1.2`,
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

  updateJob(58, 'Cinema Motion Render', 'Rendering native 1080x1920 Mr Meer Official Cinema Short...');
  const stageHtml = buildKnuckleShortStageHtml(timelineCfg);
  const assetSrv = await startStageAssetServer(stageHtml, seqRoot, {
    '/img/hook_joint.jpg': assets.imgHookJoint,
    '/img/doctor_exp.jpg': assets.imgDoctorExp,
    '/img/xray_hands.jpg': assets.imgXrayHands,
    '/img/mri_bubble.jpg': assets.imgMriBubble,
    '/img/healthy_hand.jpg': assets.imgHealthyHand,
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
      pageA.waitForFunction(() => Boolean((window as unknown as { __STAGE_READY__?: boolean }).__STAGE_READY__), { timeout: 25000 }),
      pageB.waitForFunction(() => Boolean((window as unknown as { __STAGE_READY__?: boolean }).__STAGE_READY__), { timeout: 25000 }),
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
      if (f % 48 === 0) {
        updateJob(60 + Math.round((f / totalFrames) * 34), 'Cinema Motion Render', `Rendered ${f}/${totalFrames} frames`);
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
  if (probe.videoCodec !== 'h264' || probe.audioCodec !== 'aac' || probe.durationSec < 18) {
    throw new Error(`FFprobe verification failed: ${JSON.stringify(probe)}`);
  }

  // Generate 1080x1920 Portrait High-CTR Thumbnail JPG
  await renderPortraitThumbnailJpg({
    bgImagePath: assets.imgHookJoint,
    topLine: 'UNGLI CHATKHANA',
    highlightLine: 'ARTHRITIS HOTA HAI?!',
    bottomHook: '60 SAAL KA SHOCKING SACH!',
    accentHex: '#FB7185',
    outPath: thumbOutPath,
  });

  updateJob(
    100,
    'Verified & Ready',
    `Rendered ${probe.durationSec.toFixed(1)}s 1080x1920 H.264 + AAC Short (Mr Meer Official + Charon Documentary Voice + Portrait Thumbnail).`
  );
  return {
    videoUrl: `/outputs/${finalFilename}`,
    thumbnailUrl: `/outputs/${thumbFilename}`,
    downloadName: finalFilename,
    probe,
  };
}
