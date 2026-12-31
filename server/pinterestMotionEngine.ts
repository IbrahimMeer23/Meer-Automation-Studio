import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { assembleStereoPcmTrack, synthesizeUniformBaritoneWav } from './fakeGuruRenderer.ts';
import { probeMedia, runCmd } from './media.ts';
import { MAYANK_SHORTS_LOCKED_SPEC, MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { ProbeResult, ProductionJob } from './types.ts';

export interface PinterestBeatSpec {
  id: string;
  spokenText: string;
  sfxCues: Array<{ sfx: keyof typeof MAYANK_SHORTS_LOCKED_SPEC.sfxMap; offsetFrac: number; gain?: number }>;
  renderHtml: (ctx: PinterestHtmlContext) => Promise<string>;
}

export interface PinterestHtmlContext {
  antonFontUri: string;
  serifBoldFontUri: string;
  serifRegFontUri: string;
  grainDataUri: string;
  captionChunks: Array<{ text: string; startFrac: number; endFrac: number }>;
  baseCss: () => string;
  captionLayerHtml: () => string;
  driverScript: () => string;
}

const SW = 1080;
const SH = 1920;
const FPS = 30;

async function fileToDataUri(filePath: string, mime: string): Promise<string> {
  const buf = await fs.readFile(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

function buildCaptionChunks(text: string): Array<{ text: string; startFrac: number; endFrac: number }> {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const chunks: string[] = [];
  let i = 0;
  while (i < words.length) {
    const take = Math.min(4, words.length - i);
    chunks.push(words.slice(i, i + take).join(' '));
    i += take;
  }
  if (chunks.length === 0) return [];
  const totalChars = chunks.reduce((acc, c) => acc + c.length, 0) || 1;
  let cursor = 0;
  return chunks.map((chunk, idx) => {
    const share = chunk.length / totalChars;
    const startFrac = cursor;
    const endFrac = idx === chunks.length - 1 ? 0.98 : Math.min(0.98, cursor + share * 0.96);
    cursor = endFrac;
    return { text: chunk, startFrac, endFrac };
  });
}

function buildPinterestBaseCss(ctx: {
  antonFontUri: string;
  serifBoldFontUri: string;
  serifRegFontUri: string;
  grainDataUri: string;
}): string {
  return `
    @font-face {
      font-family: 'EditSans';
      src: url('${ctx.antonFontUri}') format('truetype');
      font-weight: 400;
    }
    @font-face {
      font-family: 'EditSerif';
      src: url('${ctx.serifRegFontUri}') format('truetype');
      font-weight: 400;
    }
    @font-face {
      font-family: 'EditSerif';
      src: url('${ctx.serifBoldFontUri}') format('truetype');
      font-weight: 700;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { zoom: 0.5; }
    html, body {
      width: 1080px; height: 1920px; overflow: hidden;
      background: #060a14;
      font-family: 'Inter', 'Helvetica Neue', Arial, sans-serif;
      color: #f8fafc;
    }
    .canvas-bg {
      position: absolute; inset: 0; overflow: hidden;
      background:
        radial-gradient(circle at 22% 20%, rgba(56, 189, 248, 0.16), transparent 48%),
        radial-gradient(circle at 78% 68%, rgba(236, 72, 153, 0.14), transparent 52%),
        linear-gradient(168deg, #070b15 0%, #0d1629 52%, #080d19 100%);
    }
    .ambient-grid {
      position: absolute; inset: -40px; pointer-events: none;
      background-image:
        linear-gradient(rgba(148, 163, 184, 0.045) 1px, transparent 1px),
        linear-gradient(90deg, rgba(148, 163, 184, 0.045) 1px, transparent 1px);
      background-size: 90px 90px;
      mask-image: radial-gradient(circle at 50% 45%, black 32%, transparent 82%);
    }
    .film-grain {
      position: absolute; inset: 0; pointer-events: none; z-index: 40;
      background: url('${ctx.grainDataUri}') repeat;
      background-size: 540px 540px;
      opacity: 0.11;
      mix-blend-mode: overlay;
    }
    .soft-vignette {
      position: absolute; inset: 0; pointer-events: none; z-index: 38;
      background: radial-gradient(circle at 50% 44%, transparent 48%, rgba(3, 5, 12, 0.72) 100%);
    }
    .stage-visual {
      position: absolute; left: 0; right: 0; top: 120px; bottom: 420px;
      z-index: 20;
    }
    .caption-dock {
      position: absolute; left: 68px; right: 68px; bottom: 230px;
      z-index: 60; display: flex; justify-content: center; align-items: center;
      text-align: center; pointer-events: none; min-height: 150px;
    }
    .caption-pill {
      display: inline-block;
      font-family: 'Inter', 'Helvetica Neue', Arial, sans-serif;
      font-weight: 900; font-size: 54px; line-height: 1.24; letter-spacing: -0.4px;
      color: #FFFFFF;
      text-shadow:
        0 6px 26px rgba(0, 0, 0, 0.96),
        0 2px 8px rgba(0, 0, 0, 0.98),
        0 0 28px rgba(6, 10, 20, 0.85);
      max-width: 930px;
      padding: 12px 24px;
      border-radius: 22px;
      background: radial-gradient(ellipse at center, rgba(6, 10, 20, 0.52) 0%, rgba(6, 10, 20, 0.0) 78%);
    }
    .caption-highlight {
      color: #FFD166;
      text-shadow:
        0 0 24px rgba(255, 209, 102, 0.45),
        0 4px 16px rgba(0, 0, 0, 0.96);
    }
    .point-pill {
      display: inline-flex; align-items: center; gap: 14px;
      background: rgba(15, 23, 42, 0.72);
      backdrop-filter: blur(18px);
      border: 1.5px solid rgba(255, 255, 255, 0.22);
      border-radius: 999px;
      padding: 14px 32px;
      font-weight: 800; font-size: 30px; letter-spacing: 2.5px; text-transform: uppercase;
      color: #f8fafc;
      box-shadow: 0 20px 48px rgba(0, 0, 0, 0.48);
    }
  `;
}

function buildDriverScript(chunks: Array<{ text: string; startFrac: number; endFrac: number }>): string {
  const jsonChunks = JSON.stringify(chunks);
  return `
    const __easeOutExpo = (x) => {
      const t = Math.max(0, Math.min(1, x));
      return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    };
    const __easeInOutCubic = (x) => {
      const t = Math.max(0, Math.min(1, x));
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    };
    const __easeOutBack = (x) => {
      const t = Math.max(0, Math.min(1, x));
      const c1 = 1.5, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    };
    const __chunks = ${jsonChunks};
    window.__updateCaption = (t, dur) => {
      const el = document.getElementById('captionLine');
      if (!el || __chunks.length === 0) return;
      const p = Math.min(0.999, Math.max(0, t / Math.max(0.5, dur)));
      let active = __chunks[__chunks.length - 1];
      for (const c of __chunks) {
        if (p >= c.startFrac && p <= c.endFrac) { active = c; break; }
      }
      const words = active.text.split(' ');
      const localP = Math.max(0, Math.min(1, (p - active.startFrac) / Math.max(0.01, active.endFrac - active.startFrac)));
      const focusIdx = Math.min(words.length - 1, Math.floor(localP * words.length));
      el.innerHTML = words.map((w, i) => i === focusIdx ? '<span class="caption-highlight">' + w + '</span>' : w).join(' ');
    };
  `;
}

async function buildAmbientCuriosityMusicWav(params: {
  totalSec: number;
  wonderStartSec: number;
  outWav: string;
}): Promise<void> {
  const { totalSec, wonderStartSec, outWav } = params;
  const sampleRate = 44100;
  const channels = 2;
  const totalFrames = Math.max(sampleRate, Math.ceil(totalSec * sampleRate));
  const buf = Buffer.allocUnsafe(44 + totalFrames * channels * 2);

  const act1Chords = [
    [174.61, 220.0, 261.63, 329.63, 392.0],
    [146.83, 220.0, 261.63, 329.63, 349.23],
    [116.54, 174.61, 220.0, 293.66, 349.23],
    [130.81, 174.61, 196.0, 261.63, 329.63],
  ];
  const act2Chords = [
    [174.61, 261.63, 329.63, 440.0, 523.25],
    [196.0, 293.66, 349.23, 493.88, 587.33],
    [220.0, 329.63, 392.0, 523.25, 659.25],
    [174.61, 261.63, 329.63, 440.0, 523.25],
  ];

  let rng = 1234567;
  const nextRand = () => {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return (rng / 4294967296) * 2 - 1;
  };

  const bpm = 96;
  const beatLen = 60 / bpm;

  for (let i = 0; i < totalFrames; i++) {
    const t = i / sampleRate;
    const barIdx = Math.floor(t / (beatLen * 4)) % 4;
    const inWonder = t >= wonderStartSec;
    const chords = inWonder ? act2Chords : act1Chords;
    const chord = chords[barIdx];

    const barPhase = (t % (beatLen * 4)) / (beatLen * 4);
    const padEnv = 0.55 + 0.45 * Math.sin(Math.PI * barPhase);
    const padL =
      Math.sin(2 * Math.PI * (chord[0] * 0.5) * t) * 0.24 * padEnv +
      Math.sin(2 * Math.PI * chord[1] * t) * 0.15 * padEnv +
      Math.sin(2 * Math.PI * chord[2] * t) * 0.12 * padEnv;
    const padR =
      Math.sin(2 * Math.PI * (chord[0] * 0.5) * t) * 0.24 * padEnv +
      Math.sin(2 * Math.PI * (chord[1] + 0.6) * t) * 0.15 * padEnv +
      Math.sin(2 * Math.PI * chord[3] * t) * 0.11 * padEnv;

    const eighthIdx = Math.floor(t / (beatLen * 0.5));
    const eighthPos = (t % (beatLen * 0.5)) / (beatLen * 0.5);
    const arpFreq = chord[(eighthIdx % 4) + 1] * (inWonder && eighthIdx % 8 === 7 ? 2 : 1);
    const pluckEnv = Math.exp(-eighthPos * 4.6);
    const pluck =
      (Math.sin(2 * Math.PI * arpFreq * t) * 0.17 +
        Math.sin(2 * Math.PI * arpFreq * 2 * t) * 0.045) *
      pluckEnv;

    const beatIdx = Math.floor(t / beatLen);
    const beatPos = (t % beatLen) / beatLen;
    let kick = 0;
    if (beatIdx % 2 === 0 && beatPos < 0.25) {
      const kFreq = 54 + 68 * Math.exp(-beatPos * 28);
      kick = Math.sin(2 * Math.PI * kFreq * (beatPos * beatLen)) * 0.24 * Math.exp(-beatPos * 14);
    }
    let shaker = 0;
    if (beatIdx % 2 === 1 && beatPos < 0.08) {
      shaker = nextRand() * 0.04 * Math.exp(-beatPos * 38);
    }

    const fadeIn = t < 0.35 ? t / 0.35 : 1;
    const fadeOut = totalSec - t < 1.5 ? Math.max(0, (totalSec - t) / 1.5) : 1;
    const masterGain = fadeIn * fadeOut * 0.90;

    const panPluckL = pluck * (eighthIdx % 2 === 0 ? 0.72 : 0.45);
    const panPluckR = pluck * (eighthIdx % 2 === 0 ? 0.45 : 0.72);

    const l = Math.max(-1, Math.min(1, (padL + panPluckL + kick + shaker) * masterGain));
    const r = Math.max(-1, Math.min(1, (padR + panPluckR + kick + shaker) * masterGain));

    const off = 44 + i * 4;
    buf.writeInt16LE(Math.round(l * 32767), off);
    buf.writeInt16LE(Math.round(r * 32767), off + 2);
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

export async function producePinterestMotionShort(params: {
  job: ProductionJob;
  beats: PinterestBeatSpec[];
  outputDir: string;
  customCoverImagePath?: string;
  renderFallbackCoverHtml?: (ctx: Pick<PinterestHtmlContext, 'antonFontUri' | 'serifBoldFontUri' | 'grainDataUri'>) => string;
  updateJob: (progress: number, stage: string, message?: string) => void;
}): Promise<{
  videoUrl: string;
  thumbnailUrl: string;
  downloadName: string;
  probe: ProbeResult;
}> {
  const { job, beats, outputDir, customCoverImagePath, renderFallbackCoverHtml, updateJob } = params;
  const workDir = `/tmp/mrmeer_pin_${job.id}`;
  await fs.mkdir(workDir, { recursive: true });

  const assetsRoot = path.resolve(process.cwd(), MAYANK_SHORTS_LOCKED_SPEC.assetsRoot);

  const browser: Browser = await chromium.launch({
    executablePath: '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });

  try {
    updateJob(8, 'Design & Typography', 'Loading minimalist editorial fonts, textures & clean SFX...');
    const [grainDataUri, antonFontUri, serifBoldFontUri, serifRegFontUri] = await Promise.all([
      fileToDataUri(path.join(assetsRoot, 'textures', 'grain.png'), 'image/png'),
      fileToDataUri(path.join(assetsRoot, 'fonts', 'Anton-Regular.ttf'), 'font/ttf'),
      fileToDataUri(path.join(assetsRoot, 'fonts', 'NotoSerif-Bold.ttf'), 'font/ttf'),
      fileToDataUri(path.join(assetsRoot, 'fonts', 'NotoSerif-Regular.ttf'), 'font/ttf'),
    ]);

    const sfxWavMap: Record<string, string> = {};
    for (const [key, fname] of Object.entries(MAYANK_SHORTS_LOCKED_SPEC.sfxMap)) {
      const srcPath = path.join(assetsRoot, 'sfx', fname);
      const normPath = path.join(workDir, `sfx_${key}.wav`);
      await runCmd('ffmpeg', [
        '-y', '-threads', '2', '-i', srcPath,
        '-af', 'volume=0.82,afade=t=in:st=0:d=0.01',
        '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', normPath,
      ]);
      sfxWavMap[key] = normPath;
    }

    updateJob(16, 'Voiceover', `Synthesizing ${beats.length} clean documentary beats...`);
    const rawWavs: string[] = [];
    const rawDurs: number[] = [];

    for (let i = 0; i < beats.length; i++) {
      const { buf, fromCache } = await synthesizeUniformBaritoneWav(beats[i].spokenText);
      const rawPath = path.join(workDir, `vo_raw_${i}.wav`);
      await fs.writeFile(rawPath, buf);
      rawWavs.push(rawPath);
      rawDurs.push((await probeMedia(rawPath)).durationSec);
      updateJob(16 + Math.round(((i + 1) / beats.length) * 18), 'Voiceover', `Voice beat ${i + 1}/${beats.length} ready (${rawDurs[i].toFixed(1)}s)`);
      if (!fromCache && i < beats.length - 1) {
        await new Promise((r) => setTimeout(r, 250));
      }
    }

    const beatPauseSec = 0.22;
    const endPauseSec = 0.65;
    const gapsTotal = beatPauseSec * (beats.length - 1) + endPauseSec;
    const rawSum = rawDurs.reduce((a, b) => a + b, 0);
    let tempo = 1.0;
    if (rawSum + gapsTotal > 52.0) tempo = Math.min(1.16, rawSum / (50.0 - gapsTotal));

    const normWavs: string[] = [];
    const timings: Array<{ startSec: number; exactFrames: number; cutDurSec: number; beat: PinterestBeatSpec }> = [];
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

    const totalDurSec = frameCursor / FPS; // ZERO thumbnail frames appended inside playback video!
    const wonderStartSec = timings[Math.max(0, timings.length - 2)].startSec;

    updateJob(40, 'Music & Audio Master', `Mixing audible ambient curiosity background music (${totalDurSec.toFixed(1)}s) + SFX + Voice...`);
    const voiceInputs = timings.map((t, idx) => ({ path: normWavs[idx], startSec: t.startSec, gain: 1.60 }));
    const sfxInputs: Array<{ path: string; startSec: number; gain: number }> = [];
    timings.forEach((t) => {
      for (const cue of t.beat.sfxCues) {
        sfxInputs.push({
          path: sfxWavMap[cue.sfx],
          startSec: Math.max(0, t.startSec + cue.offsetFrac * t.cutDurSec),
          gain: cue.gain ?? 0.65,
        });
      }
    });

    const voiceTrackWav = path.join(workDir, 'voice.wav');
    const sfxTrackWav = path.join(workDir, 'sfx.wav');
    const musicWav = path.join(workDir, 'ambient_music.wav');
    const rawMixedWav = path.join(workDir, 'raw_mixed.wav');
    const finalAudioWav = path.join(workDir, 'final_lufs14.wav');

    await assembleStereoPcmTrack(voiceInputs, totalDurSec, voiceTrackWav);
    await assembleStereoPcmTrack(sfxInputs, totalDurSec, sfxTrackWav);
    await buildAmbientCuriosityMusicWav({ totalSec: totalDurSec, wonderStartSec, outWav: musicWav });

    const audibleMusicMixFilter =
      '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.88[mus];' +
      '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=3[vo_sc1][vo_sc2][vo_mix];' +
      '[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.58[sfx];' +
      '[mus][vo_sc1]sidechaincompress=threshold=0.035:ratio=1.65:attack=20:release=280[mus_ducked];' +
      '[sfx][vo_sc2]sidechaincompress=threshold=0.025:ratio=3.2:attack=12:release=180[sfx_ducked];' +
      '[mus_ducked][vo_mix][sfx_ducked]amix=inputs=3:duration=first:dropout_transition=1:normalize=0,alimiter=limit=0.96[outa]';

    await runCmd('ffmpeg', [
      '-y', '-threads', '2',
      '-i', musicWav, '-i', voiceTrackWav, '-i', sfxTrackWav,
      '-filter_complex', audibleMusicMixFilter,
      '-map', '[outa]', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', rawMixedWav,
    ]);

    await runCmd('ffmpeg', [
      '-y', '-threads', '2', '-i', rawMixedWav,
      '-af', 'loudnorm=I=-14:TP=-1.0:LRA=7',
      '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', finalAudioWav,
    ]);

    const safeSlug = `mr-meer-official-short-${job.id}`;
    const finalFilename = `${safeSlug}.mp4`;
    const thumbFilename = `${safeSlug}-thumb.jpg`;
    const finalOutPath = path.join(outputDir, finalFilename);
    const thumbOutPath = path.join(outputDir, thumbFilename);

    // Prepare dedicated 1080x1920 cover thumbnail WITHOUT inserting it into video playback frames!
    updateJob(48, 'Custom Cover Thumbnail', 'Preparing cover thumbnail (hidden from video playback stream)...');
    if (customCoverImagePath && fsSync.existsSync(customCoverImagePath)) {
      await runCmd('ffmpeg', [
        '-y', '-i', customCoverImagePath,
        '-vf', `scale=${SW}:${SH}:force_original_aspect_ratio=increase,crop=${SW}:${SH},setsar=1`,
        '-q:v', '2',
        thumbOutPath,
      ]);
    } else if (renderFallbackCoverHtml) {
      const coverPage = await browser.newPage({ viewport: { width: SW, height: SH } });
      try {
        await coverPage.setContent(renderFallbackCoverHtml({ antonFontUri, serifBoldFontUri, grainDataUri }), { waitUntil: 'load' });
        await coverPage.evaluate(async () => {
          if (document.fonts && document.fonts.ready) await document.fonts.ready;
        });
        await coverPage.screenshot({ path: thumbOutPath, type: 'jpeg', quality: 92 });
      } finally {
        await coverPage.close().catch(() => {});
      }
    }

    const cutsDir = path.join(workDir, 'cuts');
    await fs.mkdir(cutsDir, { recursive: true });
    const cutFiles: string[] = [];

    const { spawn } = await import('node:child_process');
    for (let i = 0; i < timings.length; i++) {
      const seg = timings[i];
      const { beat, exactFrames, cutDurSec } = seg;
      updateJob(52 + Math.round((i / timings.length) * 38), 'Motion Graphics', `Rendering Scene ${i + 1}/${timings.length}...`);

      const captionChunks = buildCaptionChunks(beat.spokenText);
      const html = await beat.renderHtml({
        antonFontUri,
        serifBoldFontUri,
        serifRegFontUri,
        grainDataUri,
        captionChunks,
        baseCss: () => buildPinterestBaseCss({ antonFontUri, serifBoldFontUri, serifRegFontUri, grainDataUri }),
        captionLayerHtml: () => `<div class="caption-dock"><div class="caption-pill" id="captionLine"></div></div>`,
        driverScript: () => buildDriverScript(captionChunks),
      });

      const cutMp4 = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.mp4`);
      const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 });
      try {
        await page.setContent(html, { waitUntil: 'load' });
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
            else reject(new Error(`Scene ${i} encode failed (${code}): ${stderr.slice(-400)}`));
          });

          (async () => {
            try {
              for (let f = 0; f < exactFrames; f++) {
                const tSec = f / FPS;
                await page.evaluate(
                  ({ t, d }) => {
                    const w = window as unknown as {
                      __updateCaption?: (t: number, d: number) => void;
                      __setFrameTime?: (t: number, d: number) => void;
                    };
                    if (w.__updateCaption) w.__updateCaption(t, d);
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

    updateJob(93, 'Final Mux', 'Muxing clean 1080x1920 30fps H.264 + AAC -14 LUFS Short & attaching hidden cover metadata...');
    const concatList = path.join(workDir, 'concat.txt');
    await fs.writeFile(concatList, cutFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');

    const rawMuxMp4 = path.join(workDir, 'raw_mux.mp4');
    await runCmd('ffmpeg', [
      '-y', '-f', 'concat', '-safe', '0', '-i', concatList,
      '-i', finalAudioWav,
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k',
      '-shortest', '-movflags', '+faststart',
      rawMuxMp4,
    ], 120000);

    // Attach cover art stream purely as MP4 attached_pic (invisible during playback!)
    await runCmd('ffmpeg', [
      '-y', '-i', rawMuxMp4, '-i', thumbOutPath,
      '-map', '0:v:0', '-map', '0:a:0', '-map', '1:v:0',
      '-c:v:0', 'copy', '-c:a:0', 'copy', '-c:v:1', 'mjpeg',
      '-disposition:v:0', 'default',
      '-disposition:v:1', 'attached_pic',
      '-movflags', '+faststart',
      finalOutPath,
    ], 120000);

    const probe = await probeMedia(finalOutPath);
    if (probe.videoCodec !== 'h264' || probe.audioCodec !== 'aac' || probe.width !== 1080 || probe.height !== 1920) {
      throw new Error(`Short FFprobe verification failed: ${JSON.stringify(probe)}`);
    }

    updateJob(100, 'Verified & Ready', `Rendered ${probe.durationSec.toFixed(1)}s 1080x1920 Pinterest-style Short with audible BGM & hidden MP4 cover art.`);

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
