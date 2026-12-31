import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { assembleStereoPcmTrack, synthesizeUniformBaritoneWav } from './fakeGuruRenderer.ts';
import { probeMedia, runCmd } from './media.ts';
import { MAYANK_SHORTS_LOCKED_SPEC, MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { ProbeResult, ProductionJob } from './types.ts';

export type MayankCameraMove = 'push' | 'pull' | 'whip' | 'tilt' | 'travel' | 'shake' | 'drift';
export type MayankSfxKey = keyof typeof MAYANK_SHORTS_LOCKED_SPEC.sfxMap;

export interface MayankSfxCue {
  sfx: MayankSfxKey;
  offsetFrac: number; // 0.0 to 0.95 inside beat duration
  gain?: number;
}

export interface MayankSceneBeat {
  id: string;
  phase: 'pain' | 'poke' | 'reason' | 'fix_music_switch' | 'payoff' | 'cta';
  spokenText: string;
  captionLine: string;
  plateFile: string;
  cameraMove: MayankCameraMove;
  titleLine1: string;
  titleLine2: string;
  titleLine2Color: '#FFD166' | '#FF4A64' | '#3BE07A' | '#38BDF8';
  sfxCues: MayankSfxCue[];
  renderSceneHtml: (helpers: MayankHtmlHelpers) => Promise<string>;
}

export interface MayankHtmlHelpers {
  plateDataUri: string;
  grainDataUri: string;
  antonFontUri: string;
  serifBoldFontUri: string;
  serifRegFontUri: string;
  loadPropUri: (fileName: string) => Promise<string>;
  sharedSceneCss: (plateUri: string, camMove: MayankCameraMove) => string;
  renderGlobalOverlays: (title1: string, title2: string, title2Color: string, captionText: string) => string;
}

const SW = MAYANK_SHORTS_LOCKED_SPEC.width; // 1080
const SH = MAYANK_SHORTS_LOCKED_SPEC.height; // 1920
const FPS = MAYANK_SHORTS_LOCKED_SPEC.fps; // 30

async function fileToDataUri(filePath: string, mime: string): Promise<string> {
  const buf = await fs.readFile(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

export function buildMayankSharedCss(params: {
  plateUri: string;
  grainUri: string;
  antonFontUri: string;
  serifBoldFontUri: string;
  serifRegFontUri: string;
  cameraMove: MayankCameraMove;
}): string {
  return `
    @font-face {
      font-family: 'MayankAnton';
      src: url('${params.antonFontUri}') format('truetype');
      font-weight: 400;
      font-style: normal;
    }
    @font-face {
      font-family: 'MayankSerif';
      src: url('${params.serifRegFontUri}') format('truetype');
      font-weight: 400;
      font-style: normal;
    }
    @font-face {
      font-family: 'MayankSerif';
      src: url('${params.serifBoldFontUri}') format('truetype');
      font-weight: 700;
      font-style: normal;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { zoom: 0.5; }
    html, body {
      width: 1080px; height: 1920px; overflow: hidden;
      background: #0d0f13;
      font-family: 'MayankAnton', Impact, 'Arial Black', sans-serif;
      color: #ffffff;
    }
    .world-stage {
      position: absolute; inset: 0; overflow: hidden;
      transform-origin: center center;
    }
    .world-plate {
      position: absolute; inset: -90px;
      background: url('${params.plateUri}') center center / cover no-repeat;
      filter: contrast(1.06) saturate(1.06);
      transform-origin: center center;
    }
    .top-left-vignette {
      position: absolute; inset: 0; pointer-events: none;
      background:
        linear-gradient(180deg, rgba(6,8,12,0.82) 0%, rgba(6,8,12,0.44) 24%, rgba(6,8,12,0.06) 46%, rgba(6,8,12,0.18) 76%, rgba(6,8,12,0.86) 100%),
        radial-gradient(circle at 22% 16%, rgba(0,0,0,0.58) 0%, transparent 56%);
    }
    .paper-crease {
      position: absolute; left: 538px; top: 0; bottom: 0; width: 4px; pointer-events: none;
      background: linear-gradient(90deg, rgba(0,0,0,0.28), rgba(255,255,255,0.14), rgba(0,0,0,0.14));
      opacity: 0.55;
      z-index: 42;
    }
    .binder-dots {
      position: absolute; left: 22px; top: 140px; bottom: 260px; width: 16px;
      display: flex; flex-direction: column; justify-content: space-between;
      pointer-events: none; z-index: 42;
    }
    .binder-dot {
      width: 12px; height: 12px; border-radius: 999px;
      background: rgba(12,14,18,0.46);
      box-shadow: inset 0 2px 3px rgba(0,0,0,0.75), 0 1px 1px rgba(255,255,255,0.22);
    }
    .grain-overlay {
      position: absolute; inset: 0; pointer-events: none; z-index: 45;
      background: url('${params.grainUri}') repeat;
      background-size: 540px 540px;
      opacity: 0.19;
      mix-blend-mode: overlay;
    }
    /* Reserved Top-Left 28% Safe Title Zone */
    .title-zone {
      position: absolute; top: 82px; left: 66px; right: 64px; height: 420px;
      z-index: 50; display: flex; flex-direction: column; align-items: flex-start;
      pointer-events: none;
    }
    .t-line1 {
      font-family: 'MayankAnton', sans-serif;
      font-size: 90px; line-height: 0.96; letter-spacing: 2px;
      text-transform: uppercase; color: #FFFFFF;
      text-shadow: 0 8px 0 rgba(0,0,0,0.72), 0 18px 34px rgba(0,0,0,0.85);
      transform-origin: left center;
    }
    .t-line2 {
      font-family: 'MayankAnton', sans-serif;
      font-size: 102px; line-height: 0.96; letter-spacing: 2px;
      text-transform: uppercase; margin-top: 10px;
      transform-origin: left center;
    }
    /* Physical Stage Lower 70% */
    .prop-stage {
      position: absolute; left: 0; right: 0; top: 470px; bottom: 265px;
      z-index: 25;
    }
    /* Synced Clean Roman Urdu Caption above Shorts Bottom Safe Margin */
    .caption-band {
      position: absolute; left: 56px; right: 56px; bottom: 162px;
      z-index: 60; text-align: center; pointer-events: none;
    }
    .caption-text {
      font-family: 'MayankAnton', sans-serif;
      font-size: 46px; line-height: 1.15; letter-spacing: 1px;
      text-transform: uppercase; color: #FFFDF7;
      -webkit-text-stroke: 2.5px #090b10;
      paint-order: stroke fill;
      text-shadow: 0 6px 20px rgba(0,0,0,0.95);
    }
    /* Reusable Tactile Components */
    .split-flap-box {
      display: inline-flex; flex-direction: column; align-items: center;
      background: linear-gradient(180deg, #1b1f27 0%, #101318 100%);
      border: 3px solid rgba(255,255,255,0.22);
      border-radius: 22px; padding: 18px 28px 20px;
      box-shadow: 0 22px 46px rgba(0,0,0,0.68), inset 0 2px 0 rgba(255,255,255,0.16);
      position: relative;
    }
    .split-flap-row {
      display: flex; align-items: center; gap: 10px; position: relative;
    }
    .flap-digit {
      min-width: 78px; height: 110px; border-radius: 12px;
      background: linear-gradient(180deg, #2b303c 0%, #1d212a 49%, #151820 51%, #232732 100%);
      border: 2px solid rgba(255,255,255,0.16);
      display: flex; align-items: center; justify-content: center;
      font-size: 84px; color: #FFFFFF; line-height: 1;
      box-shadow: 0 8px 18px rgba(0,0,0,0.55);
      position: relative;
    }
    .flap-digit::after {
      content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 3px;
      background: rgba(0,0,0,0.75); box-shadow: 0 1px 0 rgba(255,255,255,0.1);
    }
    .flap-unit {
      font-size: 40px; letter-spacing: 2px; color: #FFD166; margin-left: 8px;
    }
    .flap-sub {
      font-family: 'MayankSerif', Georgia, serif; font-weight: 700;
      font-size: 24px; letter-spacing: 1px; color: #cbd5e1; margin-top: 10px;
    }
    .source-card {
      background: #f5efe0; color: #16181d;
      border-radius: 14px; border: 2px solid #d4c4a2;
      border-left: 12px solid #d92638;
      padding: 20px 26px;
      box-shadow: 0 22px 44px rgba(0,0,0,0.55);
      font-family: 'MayankSerif', Georgia, serif;
    }
    .source-kicker {
      font-family: 'MayankAnton', sans-serif;
      font-size: 22px; letter-spacing: 2.5px; color: #b91c1c; text-transform: uppercase;
    }
    .source-title {
      font-weight: 700; font-size: 32px; line-height: 1.18; color: #111827; margin-top: 4px;
    }
    .source-meta {
      font-weight: 400; font-size: 23px; color: #475569; margin-top: 6px;
    }
  `;
}

export function renderMayankGlobalOverlays(
  title1: string,
  title2: string,
  title2Color: string,
  captionText: string
): string {
  const dots = Array.from({ length: 12 })
    .map(() => `<div class="binder-dot"></div>`)
    .join('');
  return `
    <div class="top-left-vignette"></div>
    <div class="paper-crease"></div>
    <div class="binder-dots">${dots}</div>
    <div class="grain-overlay"></div>
    <div class="title-zone">
      <div class="t-line1" id="mayankTitle1">${escapeHtml(title1)}</div>
      <div class="t-line2" id="mayankTitle2" style="color:${title2Color}; text-shadow: 0 8px 0 rgba(0,0,0,0.75), 0 0 36px ${title2Color}70;">${escapeHtml(title2)}</div>
    </div>
    <div class="caption-band">
      <div class="caption-text" id="mayankCaption">${escapeHtml(captionText)}</div>
    </div>
  `;
}

// Helper injected cleanly into HTML scenes to drive camera physics + staggered TwoBeatTitle
export function getMayankCameraDriverScript(camMove: MayankCameraMove): string {
  return `
    const __easeOutBack = (x) => {
      const t = Math.max(0, Math.min(1, x));
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    };
    const __easeOutCubic = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
    const __updateMayankStage = (t, dur) => {
      const p = t / Math.max(0.5, dur);
      const t1 = document.getElementById('mayankTitle1');
      const t2 = document.getElementById('mayankTitle2');
      if (t1) {
        const a1 = __easeOutCubic(t / 0.28);
        const s1 = 0.86 + 0.14 * __easeOutBack(Math.min(1, t / 0.34));
        t1.style.opacity = String(a1);
        t1.style.transform = 'translateY(' + ((1 - a1) * 28).toFixed(1) + 'px) scale(' + s1.toFixed(3) + ')';
      }
      if (t2) {
        const lt = Math.max(0, t - 0.30);
        const a2 = __easeOutCubic(lt / 0.28);
        const s2 = 0.80 + 0.20 * __easeOutBack(Math.min(1, lt / 0.36));
        t2.style.opacity = String(a2);
        t2.style.transform = 'translateY(' + ((1 - a2) * 32).toFixed(1) + 'px) scale(' + s2.toFixed(3) + ')';
      }
      const world = document.getElementById('worldPlate');
      if (world) {
        let sc = 1.04, tx = 0, ty = 0, rot = 0;
        const m = '${camMove}';
        if (m === 'push') {
          sc = 1.02 + p * 0.08;
          ty = -14 * p;
        } else if (m === 'pull') {
          sc = 1.12 - p * 0.09;
        } else if (m === 'whip') {
          const wp = __easeOutCubic(Math.min(1, t / 0.42));
          tx = (1 - wp) * 140;
          sc = 1.08 - (1 - wp) * 0.04 + p * 0.04;
        } else if (m === 'tilt') {
          rot = -1.6 + p * 3.0;
          sc = 1.07 + p * 0.04;
        } else if (m === 'travel') {
          tx = -26 + p * 52;
          ty = 18 - p * 36;
          sc = 1.08;
        } else if (m === 'shake') {
          const decay = Math.max(0, 1 - t / 0.65);
          tx = Math.sin(t * 48) * 14 * decay;
          ty = Math.cos(t * 42) * 10 * decay;
          sc = 1.05 + p * 0.05;
        } else {
          // drift
          tx = Math.sin(t * 0.9) * 18;
          ty = Math.cos(t * 0.7) * 12;
          sc = 1.06 + p * 0.04;
        }
        world.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + sc.toFixed(4) + ') rotate(' + rot.toFixed(2) + 'deg)';
      }
    };
  `;
}

// Generate dual-state background music: Dark Mechanical Tension -> Smooth Crossfade at switchSec -> Warm Cozy Uplifting Bed
async function buildMayankDualMusicBed(params: {
  totalSec: number;
  switchSec: number;
  outWav: string;
}): Promise<void> {
  const { totalSec, switchSec, outWav } = params;
  const sampleRate = 44100;
  const channels = 2;
  const totalFrames = Math.max(sampleRate, Math.ceil(totalSec * sampleRate));
  const buf = Buffer.allocUnsafe(44 + totalFrames * channels * 2);

  // Dark tense chords (minor/sus mechanical pulse)
  const darkChords = [
    [55.0, 110.0, 130.81, 164.81], // Am bass pulse
    [48.99, 98.0, 123.47, 146.83], // G6/B
    [43.65, 87.31, 116.54, 130.81], // Fm / Bb
    [41.20, 82.41, 110.0, 123.47],  // Em
  ];
  // Calm warm cozy major-7th chords (Fix ★ reveal)
  const calmChords = [
    [130.81, 196.0, 246.94, 329.63], // Cmaj7
    [110.0, 164.81, 220.0, 261.63],  // Am7
    [87.31, 130.81, 174.61, 220.0],  // Fmaj7
    [98.0, 146.83, 196.0, 246.94],   // G6
  ];

  const fadeWindow = 1.25;

  for (let i = 0; i < totalFrames; i++) {
    const t = i / sampleRate;
    const bar = Math.floor(t / 2.0) % 4;

    // 1. Dark tense track
    const dc = darkChords[bar];
    const pulse = Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * 2.0 * t), 2);
    const subDark = Math.sin(2 * Math.PI * dc[0] * t) * 0.28 * (0.55 + 0.45 * pulse);
    const tickArp = Math.sin(2 * Math.PI * dc[3] * 2 * t) * 0.08 * Math.exp(-((t * 4) % 1) * 7.5);
    const padDarkL = Math.sin(2 * Math.PI * dc[1] * t) * 0.14 + Math.sin(2 * Math.PI * dc[2] * t) * 0.09;
    const padDarkR = Math.sin(2 * Math.PI * (dc[1] + 0.4) * t) * 0.14 + Math.sin(2 * Math.PI * (dc[2] - 0.3) * t) * 0.09;

    // 2. Calm cozy warm bed
    const cc = calmChords[bar];
    const barFrac = (t % 2.0) / 2.0;
    const bellEnv = Math.exp(-((t % 1.0) * 2.8));
    const padEnv = 0.55 + 0.45 * Math.sin(Math.PI * barFrac);
    const calmL =
      Math.sin(2 * Math.PI * cc[0] * t) * 0.18 * padEnv +
      Math.sin(2 * Math.PI * cc[1] * t) * 0.14 * (0.4 + 0.6 * bellEnv) +
      Math.sin(2 * Math.PI * cc[3] * t) * 0.09 * bellEnv;
    const calmR =
      Math.sin(2 * Math.PI * (cc[0] + 0.2) * t) * 0.18 * padEnv +
      Math.sin(2 * Math.PI * cc[2] * t) * 0.14 * (0.4 + 0.6 * bellEnv) +
      Math.sin(2 * Math.PI * cc[3] * 0.5 * t) * 0.09;

    // Crossfade weight: 0 = pure dark, 1 = pure calm
    let calmMix = 0;
    if (t >= switchSec + fadeWindow * 0.5) calmMix = 1;
    else if (t > switchSec - fadeWindow * 0.5) {
      calmMix = (t - (switchSec - fadeWindow * 0.5)) / fadeWindow;
      calmMix = calmMix * calmMix * (3 - 2 * calmMix);
    }
    const darkMix = 1 - calmMix;

    const fadeIn = t < 0.35 ? t / 0.35 : 1;
    const fadeOut = totalSec - t < 1.4 ? Math.max(0, (totalSec - t) / 1.4) : 1;
    const env = fadeIn * fadeOut * 0.68;

    const l = Math.max(-1, Math.min(1, ((subDark + tickArp + padDarkL) * darkMix + calmL * calmMix) * env));
    const r = Math.max(-1, Math.min(1, ((subDark + tickArp + padDarkR) * darkMix + calmR * calmMix) * env));

    const offset = 44 + i * 4;
    buf.writeInt16LE(Math.round(l * 32767), offset);
    buf.writeInt16LE(Math.round(r * 32767), offset + 2);
  }

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + totalFrames * channels * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(channels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * channels * 2, 28);
  buf.writeUInt16LE(channels * 2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(totalFrames * channels * 2, 40);

  await fs.writeFile(outWav, buf);
}

export async function renderMayankPortraitThumbnail(params: {
  browser: Browser;
  html: string;
  outPath: string;
}): Promise<void> {
  const { browser, html, outPath } = params;
  const page = await browser.newPage({ viewport: { width: SW, height: SH } });
  try {
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    });
    await page.screenshot({ path: outPath, type: 'jpeg', quality: 92 });
  } finally {
    await page.close().catch(() => {});
  }
}

export async function produceMayankTactileShort(params: {
  job: ProductionJob;
  beats: MayankSceneBeat[];
  outputDir: string;
  renderThumbnailHtml: (helpers: MayankHtmlHelpers) => Promise<string>;
  updateJob: (progress: number, stage: string, message?: string) => void;
}): Promise<{
  videoUrl: string;
  thumbnailUrl: string;
  downloadName: string;
  probe: ProbeResult;
}> {
  const { job, beats, outputDir, renderThumbnailHtml, updateJob } = params;
  const workDir = `/tmp/mrmeer_mayank_${job.id}`;
  await fs.mkdir(workDir, { recursive: true });

  const assetsRoot = path.resolve(process.cwd(), MAYANK_SHORTS_LOCKED_SPEC.assetsRoot);
  const propUriCache = new Map<string, string>();

  const loadPropUri = async (fileName: string): Promise<string> => {
    const existing = propUriCache.get(fileName);
    if (existing) return existing;
    const p = path.join(assetsRoot, 'props', fileName);
    const ext = path.extname(fileName).toLowerCase();
    const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
    const uri = await fileToDataUri(p, mime);
    propUriCache.set(fileName, uri);
    return uri;
  };

  const browser = await chromium.launch({
    executablePath: '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });

  try {
    updateJob(8, 'Tactile Assets', 'Loading locked paper plates, Mayank SFX & Anton display fonts...');
    const [grainDataUri, antonFontUri, serifBoldFontUri, serifRegFontUri] = await Promise.all([
      fileToDataUri(path.join(assetsRoot, 'textures', 'grain.png'), 'image/png'),
      fileToDataUri(path.join(assetsRoot, 'fonts', 'Anton-Regular.ttf'), 'font/ttf'),
      fileToDataUri(path.join(assetsRoot, 'fonts', 'NotoSerif-Bold.ttf'), 'font/ttf'),
      fileToDataUri(path.join(assetsRoot, 'fonts', 'NotoSerif-Regular.ttf'), 'font/ttf'),
    ]);

    // Convert Mayank WAV SFX to clean stereo 44.1kHz normalized buffers
    const sfxWavMap: Record<MayankSfxKey, string> = {} as Record<MayankSfxKey, string>;
    for (const [key, fname] of Object.entries(MAYANK_SHORTS_LOCKED_SPEC.sfxMap)) {
      const srcPath = path.join(assetsRoot, 'sfx', fname);
      const normPath = path.join(workDir, `sfx_${key}.wav`);
      await runCmd('ffmpeg', [
        '-y', '-threads', '2', '-i', srcPath,
        '-af', 'volume=0.92,afade=t=in:st=0:d=0.01',
        '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', normPath,
      ]);
      sfxWavMap[key as MayankSfxKey] = normPath;
    }

    updateJob(16, 'Natural Male Voice', `Synthesizing ${beats.length} tight tactile voiceover beats...`);
    const rawWavs: string[] = [];
    const rawDurs: number[] = [];

    for (let i = 0; i < beats.length; i++) {
      const { buf, fromCache } = await synthesizeUniformBaritoneWav(beats[i].spokenText);
      const rawPath = path.join(workDir, `vo_raw_${i}.wav`);
      await fs.writeFile(rawPath, buf);
      rawWavs.push(rawPath);
      rawDurs.push((await probeMedia(rawPath)).durationSec);
      updateJob(16 + Math.round(((i + 1) / beats.length) * 18), 'Natural Male Voice', `Voice beat ${i + 1}/${beats.length} ready (${rawDurs[i].toFixed(1)}s)`);
      if (!fromCache && i < beats.length - 1) {
        await new Promise((r) => setTimeout(r, 250));
      }
    }

    // Pace to ~40–48 seconds target band cleanly without rushed cadence
    const beatPauseSec = 0.22;
    const endPauseSec = 0.55;
    const gapsTotal = beatPauseSec * (beats.length - 1) + endPauseSec;
    const rawSum = rawDurs.reduce((a, b) => a + b, 0);
    let tempo = 1.0;
    if (rawSum + gapsTotal > 48.0) tempo = Math.min(1.16, rawSum / (47.0 - gapsTotal));
    else if (rawSum + gapsTotal < 36.0) tempo = Math.max(0.93, rawSum / (37.0 - gapsTotal));

    const normWavs: string[] = [];
    const timings: Array<{ startSec: number; exactFrames: number; cutDurSec: number; beat: MayankSceneBeat }> = [];
    let frameCursor = 0;

    for (let i = 0; i < beats.length; i++) {
      const nw = path.join(workDir, `vo_norm_${i}.wav`);
      if (Math.abs(tempo - 1.0) > 0.015) {
        await runCmd('ffmpeg', ['-y', '-threads', '2', '-i', rawWavs[i], '-af', `atempo=${tempo.toFixed(3)}`, '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', nw]);
      } else {
        await fs.copyFile(rawWavs[i], nw);
      }
      const dur = (await probeMedia(nw)).durationSec;
      normWavs.push(nw);

      const isLast = i === beats.length - 1;
      const desiredSegDur = dur + (isLast ? endPauseSec : beatPauseSec);
      const exactFrames = Math.max(30, Math.round(desiredSegDur * FPS));
      const startSec = frameCursor / FPS;
      timings.push({ startSec, exactFrames, cutDurSec: exactFrames / FPS, beat: beats[i] });
      frameCursor += exactFrames;
    }

    const contentDurSec = frameCursor / FPS;
    const thumbFrames = 3; // End 3-frame high-CTR portrait cover
    const totalDurSec = contentDurSec + thumbFrames / FPS;

    const fixBeat = timings.find((t) => t.beat.phase === 'fix_music_switch') ?? timings[Math.max(0, timings.length - 1)];
    const switchSec = fixBeat.startSec;

    updateJob(40, 'Audio Master', `Mastering ${totalDurSec.toFixed(1)}s dual-music bed (dark -> calm at ${switchSec.toFixed(1)}s) & SFX...`);
    const voiceInputs = timings.map((t, idx) => ({ path: normWavs[idx], startSec: t.startSec, gain: 1.78 }));
    const sfxInputs: Array<{ path: string; startSec: number; gain: number }> = [];
    timings.forEach((t) => {
      for (const cue of t.beat.sfxCues) {
        const at = Math.max(0, t.startSec + cue.offsetFrac * t.cutDurSec);
        sfxInputs.push({ path: sfxWavMap[cue.sfx], startSec: at, gain: cue.gain ?? 0.85 });
      }
    });

    const voiceTrackWav = path.join(workDir, 'voice_track.wav');
    const sfxTrackWav = path.join(workDir, 'sfx_track.wav');
    const musicWav = path.join(workDir, 'music_dual.wav');
    const rawMixedWav = path.join(workDir, 'raw_mixed.wav');
    const finalAudioWav = path.join(workDir, 'final_lufs14.wav');

    await assembleStereoPcmTrack(voiceInputs, totalDurSec, voiceTrackWav);
    await assembleStereoPcmTrack(sfxInputs, totalDurSec, sfxTrackWav);
    await buildMayankDualMusicBed({ totalSec: totalDurSec, switchSec, outWav: musicWav });

    await runCmd('ffmpeg', [
      '-y', '-threads', '2',
      '-i', musicWav,
      '-i', voiceTrackWav,
      '-i', sfxTrackWav,
      '-filter_complex', MR_MEER_LOCKED_SPEC.dualDuckMixFilter,
      '-map', '[outa]', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', rawMixedWav,
    ]);

    await runCmd('ffmpeg', [
      '-y', '-threads', '2',
      '-i', rawMixedWav,
      '-af', 'loudnorm=I=-14:TP=-1.0:LRA=7',
      '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', finalAudioWav,
    ]);

    const safeSlug = `mr-meer-official-short-${job.id}`;
    const finalFilename = `${safeSlug}.mp4`;
    const thumbFilename = `${safeSlug}-thumb.jpg`;
    const finalOutPath = path.join(outputDir, finalFilename);
    const thumbOutPath = path.join(outputDir, thumbFilename);

    const baseHelpers: Omit<MayankHtmlHelpers, 'plateDataUri' | 'sharedSceneCss' | 'renderGlobalOverlays'> = {
      grainDataUri,
      antonFontUri,
      serifBoldFontUri,
      serifRegFontUri,
      loadPropUri,
    };

    updateJob(48, 'Portrait Thumbnail', 'Rendering high-CTR 1080x1920 Mayank tactile thumbnail...');
    const thumbPlateUri = await fileToDataUri(path.join(assetsRoot, 'plates', 'mustard_paper.jpg'), 'image/jpeg');
    const thumbHtml = await renderThumbnailHtml({
      ...baseHelpers,
      plateDataUri: thumbPlateUri,
      sharedSceneCss: (p, cam) => buildMayankSharedCss({ plateUri: p, grainUri: grainDataUri, antonFontUri, serifBoldFontUri, serifRegFontUri, cameraMove: cam }),
      renderGlobalOverlays: renderMayankGlobalOverlays,
    });
    await renderMayankPortraitThumbnail({ browser, html: thumbHtml, outPath: thumbOutPath });

    // Render each tactile Mayank motion-graphics beat via headless Chromium @ 30fps
    const cutsDir = path.join(workDir, 'cuts');
    await fs.mkdir(cutsDir, { recursive: true });
    const cutFiles: string[] = [];

    const { spawn } = await import('node:child_process');
    for (let i = 0; i < timings.length; i++) {
      const seg = timings[i];
      const { beat, exactFrames, cutDurSec } = seg;
      updateJob(52 + Math.round((i / timings.length) * 38), 'Tactile Motion', `Rendering Beat ${i + 1}/${timings.length}: ${beat.titleLine1} ${beat.titleLine2}...`);

      const plateDataUri = await fileToDataUri(path.join(assetsRoot, 'plates', beat.plateFile), 'image/jpeg');
      const sceneHtml = await beat.renderSceneHtml({
        ...baseHelpers,
        plateDataUri,
        sharedSceneCss: (p, cam) => buildMayankSharedCss({ plateUri: p, grainUri: grainDataUri, antonFontUri, serifBoldFontUri, serifRegFontUri, cameraMove: cam }),
        renderGlobalOverlays: renderMayankGlobalOverlays,
      });

      const cutMp4 = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.mp4`);
      const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 });
      try {
        await page.setContent(sceneHtml, { waitUntil: 'load' });
        await page.evaluate(async () => {
          if (document.fonts && document.fonts.ready) {
            await document.fonts.ready;
          }
        });

        await new Promise<void>((resolve, reject) => {
          const ff = spawn('ffmpeg', [
            '-y', '-threads', '2',
            '-f', 'image2pipe', '-vcodec', 'mjpeg', '-r', String(FPS), '-i', 'pipe:0',
            '-vf', `scale=${SW}:${SH}:flags=lanczos,setsar=1,format=yuv420p`,
            '-frames:v', String(exactFrames),
            '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19',
            '-video_track_timescale', '30000',
            ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
            cutMp4,
          ]);

          let stderr = '';
          ff.stderr.on('data', (d) => { stderr += String(d); });
          ff.on('error', reject);
          ff.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`Mayank beat ${i} encode failed (${code}): ${stderr.slice(-400)}`));
          });

          (async () => {
            try {
              for (let f = 0; f < exactFrames; f++) {
                const tSec = f / FPS;
                await page.evaluate(
                  ({ t, d }) => {
                    const w = window as unknown as {
                      __updateMayankStage?: (t: number, d: number) => void;
                      __setFrameTime?: (t: number, d: number) => void;
                    };
                    if (w.__updateMayankStage) w.__updateMayankStage(t, d);
                    if (w.__setFrameTime) w.__setFrameTime(t, d);
                  },
                  { t: tSec, d: cutDurSec }
                );
                const shot = await page.screenshot({ type: 'jpeg', quality: 88 });
                if (!ff.stdin.write(shot)) {
                  await new Promise<void>((r) => ff.stdin.once('drain', r));
                }
              }
              ff.stdin.end();
            } catch (err) {
              ff.kill('SIGKILL');
              reject(err);
            }
          })();
        });
      } finally {
        await page.close().catch(() => {});
      }

      cutFiles.push(cutMp4);
    }

    // Append 3-frame high-CTR portrait thumbnail tail for YouTube Shorts cover lock
    const thumbCutMp4 = path.join(cutsDir, 'cut_99_thumb.mp4');
    await runCmd('ffmpeg', [
      '-y', '-threads', '2',
      '-loop', '1', '-i', thumbOutPath,
      '-vf', `scale=${SW}:${SH}:force_original_aspect_ratio=increase,crop=${SW}:${SH},setsar=1,fps=${FPS},format=yuv420p`,
      '-frames:v', String(thumbFrames),
      '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18',
      '-video_track_timescale', '30000',
      ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
      thumbCutMp4,
    ]);
    cutFiles.push(thumbCutMp4);

    updateJob(93, 'Final Mux', 'Muxing 1080x1920 30fps H.264 (bt709) + AAC -14 LUFS Short MP4...');
    const concatList = path.join(workDir, 'concat.txt');
    await fs.writeFile(concatList, cutFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');

    await runCmd('ffmpeg', [
      '-y', '-f', 'concat', '-safe', '0', '-i', concatList,
      '-i', finalAudioWav,
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k',
      '-shortest', '-movflags', '+faststart',
      finalOutPath,
    ], 120000);

    const probe = await probeMedia(finalOutPath);
    if (probe.videoCodec !== 'h264' || probe.audioCodec !== 'aac' || probe.width !== 1080 || probe.height !== 1920) {
      throw new Error(`Mayank Short FFprobe check failed: ${JSON.stringify(probe)}`);
    }

    updateJob(100, 'Verified & Ready', `Rendered ${probe.durationSec.toFixed(1)}s 1080x1920 Mayank-style Tactile Short + Portrait Thumbnail.`);

    return {
      videoUrl: `/outputs/${finalFilename}`,
      thumbnailUrl: `/outputs/${thumbFilename}`,
      downloadName: finalFilename,
      probe,
    };
  } finally {
    await browser.close().catch(() => {});
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
