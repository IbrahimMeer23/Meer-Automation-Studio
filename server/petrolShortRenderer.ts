import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { chromium, type Browser } from 'playwright';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import { assembleStereoPcmTrack, synthesizeUniformBaritoneWav } from './fakeGuruRenderer.ts';
import { probeMedia, runCmd } from './media.ts';
import { MAYANK_SHORTS_LOCKED_SPEC, MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { PetrolSceneMode } from './petrol3dClient.ts';
import type { ProbeResult, ProductionJob } from './types.ts';

const SW = 1080;
const SH = 1920;
const FPS = 20;

const GEMINI_THUMB_SOURCE = path.resolve(
  process.cwd(),
  'src',
  'assets',
  'images',
  'petrol_match_thumb_v1_1797620569855.jpg'
);

export const PETROL_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'Kya Hoga Agar Bike Ki Petrol Tanki Mein Jalti Maachis Phaink Dein? 🔥😱 #Shorts',
    'Petrol Tanki Mein Maachis — Dhamaka Kyun NAHI Hota?! 🤯 #Shorts',
    'Bhari Ya Aadhi Khali Petrol Tanki: Kaun Si Zyada Khatarnak Hai? 💥⛽ #Shorts',
    'Movie Myth BUSTED! Petrol Liquid Nahi, YEH Cheez Jalti Hai 🔥⚡ #Shorts',
  ],
  description:
    'Kya hoga agar ek aadmi jalti hui maachis seedha bike ki petrol tanki mein phaink de? Filmon jaisa dhamaka hoga ya kuch aur?\n\n1️⃣ Bhari Tanki: Liquid petrol ke andar oxygen nahi hoti — maachis paani ki tarah sizzle kar ke bujh jati hai!\n2️⃣ Aadhi Khali Tanki: Petrol vapor aur oxygen ka dangerous mix jama hota hai — ek chingari se seedha flash blast!\n\nDosto, agar aapki bike mein aag lag jaye to aap us waqt kya karoge? Comment mein zaroor batana! 👇\n\n#PetrolScience #3DCutaway #MythBusted #HowItWorks #Shorts #BikeFacts',
  tags: 'petrol tank matchstick, bike petrol tanki maachis, petrol explosion myth, liquid vs vapor petrol, 3d cutaway science urdu, how petrol burns shorts',
  hashtags: ['#PetrolScience', '#3DCutaway', '#MythBusted', '#Shorts', '#BikeFacts'],
  pinnedComment: 'Dosto, agar aapki bike mein aag lag jaye to aap us waqt kya karoge? Comment mein zaroor batana! 👇',
};

interface MomentTag {
  id: string;
  text: string;
  bg: string;
  fg: string;
  topPx: number;
  startFrac: number;
  endFrac: number;
  stem?: 'down' | 'none';
}

interface PetrolBeat {
  id: string;
  mode: PetrolSceneMode;
  spokenText: string;
  tags: MomentTag[];
  sfxCues: Array<{ kind: string; offsetFrac: number; gain?: number }>;
}

interface CaptionChunk {
  text: string;
  startFrac: number;
  endFrac: number;
}

function buildCaptionChunks(text: string): CaptionChunk[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const chunks: string[] = [];
  let i = 0;
  while (i < words.length) {
    const take = Math.min(4, words.length - i);
    chunks.push(words.slice(i, i + take).join(' '));
    i += take;
  }
  if (!chunks.length) return [];
  const totalChars = chunks.reduce((acc, c) => acc + c.length, 0) || 1;
  let cursor = 0;
  return chunks.map((chunk, idx) => {
    const share = chunk.length / totalChars;
    const startFrac = cursor;
    const endFrac = idx === chunks.length - 1 ? 0.985 : Math.min(0.985, cursor + share * 0.96);
    cursor = endFrac;
    return { text: chunk, startFrac, endFrac };
  });
}

// ZERO channel name anywhere! Exact "Kya hoga agar..." hook + Smart real-life ending debate question + Minimal badges!
const PETROL_BEATS: PetrolBeat[] = [
  {
    id: 'pet_01_hook',
    mode: 'hook_drop',
    spokenText:
      'Kya hoga agar ek aadmi jalti hui maachis seedha bike ki petrol tanki mein phaink de? Filmon jaisa dhamaka hoga ya kuch aur?',
    tags: [
      { id: 't_exp', text: 'EXPLOSION?', bg: '#E11D48', fg: '#FFFFFF', topPx: 395, startFrac: 0.42, endFrac: 0.92, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'match_strike', offsetFrac: 0.14, gain: 0.92 },
      { kind: 'whoosh', offsetFrac: 0.44, gain: 0.78 },
      { kind: 'whoosh', offsetFrac: 0.80, gain: 0.65 },
    ],
  },
  {
    id: 'pet_02_full_tank',
    mode: 'full_liquid',
    spokenText:
      'Agar tanki upar tak liquid petrol se bhari hai, to maachis andar girte hi paani ki tarah bujh jayegi! Kyun ke liquid petrol mein oxygen bilkul nahi hoti.',
    tags: [
      { id: 't_noo', text: 'NO OXYGEN', bg: '#00B8FF', fg: '#04121C', topPx: 385, startFrac: 0.16, endFrac: 0.50, stem: 'down' },
      { id: 't_ext', text: 'EXTINGUISHED', bg: '#3BE07A', fg: '#041C0F', topPx: 385, startFrac: 0.52, endFrac: 0.90, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'whoosh', offsetFrac: 0.12, gain: 0.70 },
      { kind: 'liquid_plop', offsetFrac: 0.40, gain: 0.88 },
      { kind: 'sizzle_extinguish', offsetFrac: 0.42, gain: 1.0 },
    ],
  },
  {
    id: 'pet_03_vapor_science',
    mode: 'vapor_xray',
    spokenText:
      'Asli khatra petrol nahi, uski hawa mein phaili bhaap hoti hai! Jaise hi tanki aadhi khali hoti hai, andar vapor aur oxygen ka khatarnak mix jama ho jata hai.',
    tags: [
      { id: 't_vap', text: 'PETROL VAPOR', bg: '#F97316', fg: '#FFFFFF', topPx: 385, startFrac: 0.18, endFrac: 0.54, stem: 'down' },
      { id: 't_o2', text: '+ OXYGEN', bg: '#00B8FF', fg: '#04121C', topPx: 385, startFrac: 0.56, endFrac: 0.92, stem: 'down' },
    ],
    sfxCues: [
      { kind: 'whoosh', offsetFrac: 0.08, gain: 0.68 },
      { kind: 'pop', offsetFrac: 0.56, gain: 0.72 },
      { kind: 'riser', offsetFrac: 0.66, gain: 0.78 },
    ],
  },
  {
    id: 'pet_04_empty_boom',
    mode: 'vapor_boom',
    spokenText:
      'Aur is khali tanki mein ek chhoti si maachis girte hi… seedha aag ka dhamaka! Filmon se zyada asli science hairaan kar deti hai.',
    tags: [
      { id: 't_ign', text: 'IGNITION!', bg: '#FACC15', fg: '#090B0E', topPx: 380, startFrac: 0.36, endFrac: 0.88, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'whoosh', offsetFrac: 0.08, gain: 0.75 },
      { kind: 'vapor_boom', offsetFrac: 0.38, gain: 1.0 },
      { kind: 'thud', offsetFrac: 0.40, gain: 0.92 },
    ],
  },
  {
    id: 'pet_05_real_question',
    mode: 'verdict_cta',
    spokenText:
      'Dosto, agar aapki bike mein aag lag jaye to aap us waqt kya karoge? Comment mein zaroor batana, aur subscribe wale button ko ek chummi karte hue jana!',
    tags: [
      { id: 't_q', text: 'WHAT NOW?', bg: '#F97316', fg: '#FFFFFF', topPx: 385, startFrac: 0.08, endFrac: 0.50, stem: 'none' },
      { id: 't_sub', text: 'SUBSCRIBE!', bg: '#E11D48', fg: '#FFFFFF', topPx: 385, startFrac: 0.56, endFrac: 0.96, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'whoosh', offsetFrac: 0.02, gain: 0.68 },
      { kind: 'pop', offsetFrac: 0.12, gain: 0.76 },
      { kind: 'ding', offsetFrac: 0.58, gain: 0.90 },
    ],
  },
];

async function fileToDataUri(filePath: string, mime: string): Promise<string> {
  const buf = await fs.readFile(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

function writeWav(buf: Float32Array, sampleRate: number, outPath: string): Promise<void> {
  const frames = buf.length;
  const out = Buffer.allocUnsafe(44 + frames * 4);
  for (let i = 0; i < frames; i++) {
    const v = Math.max(-1, Math.min(1, buf[i]));
    const s = Math.round(v * 32767);
    const off = 44 + i * 4;
    out.writeInt16LE(s, off);
    out.writeInt16LE(s, off + 2);
  }
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + frames * 4, 4);
  out.write('WAVE', 8);
  out.write('fmt ', 12);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(2, 22);
  out.writeUInt32LE(sampleRate, 24);
  out.writeUInt32LE(sampleRate * 4, 28);
  out.writeUInt16LE(4, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36);
  out.writeUInt32LE(frames * 4, 40);
  return fs.writeFile(outPath, out);
}

// Authentic procedural petrol/match Foley SFX
async function buildPetrolFoleySfx(workDir: string): Promise<Record<string, string>> {
  const sr = 44100;
  const map: Record<string, string> = {};

  // 1) Crisp wooden match strike + tiny flare whoosh
  const stLen = Math.floor(sr * 0.42);
  const stArr = new Float32Array(stLen);
  for (let i = 0; i < stLen; i++) {
    const t = i / sr;
    const scrape = t < 0.14 ? (Math.random() - 0.5) * Math.sin((t / 0.14) * Math.PI) * 0.92 : 0;
    const flare = t >= 0.10 ? (Math.random() - 0.5) * Math.exp(-(t - 0.10) * 9.0) * 0.85 : 0;
    const crackle = t >= 0.12 ? Math.sin(2 * Math.PI * (340 + t * 900) * t) * Math.exp(-(t - 0.12) * 18) * 0.25 : 0;
    stArr[i] = Math.tanh((scrape + flare + crackle) * 1.45) * 0.92;
  }
  const pStrike = path.join(workDir, 'sfx_match_strike.wav');
  await writeWav(stArr, sr, pStrike);
  map.match_strike = pStrike;

  // 2) Liquid plop splash
  const plLen = Math.floor(sr * 0.24);
  const plArr = new Float32Array(plLen);
  for (let i = 0; i < plLen; i++) {
    const t = i / sr;
    const freq = 260 + 520 * Math.pow(Math.min(1, t / 0.14), 0.7);
    const bloop = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 22) * 0.82;
    const drop = (Math.random() - 0.5) * Math.exp(-t * 36) * 0.35;
    plArr[i] = Math.tanh((bloop + drop) * 1.35) * 0.88;
  }
  const pPlop = path.join(workDir, 'sfx_liquid_plop.wav');
  await writeWav(plArr, sr, pPlop);
  map.liquid_plop = pPlop;

  // 3) Hot match SIZZLE extinguish in liquid petrol
  const szLen = Math.floor(sr * 0.95);
  const szArr = new Float32Array(szLen);
  for (let i = 0; i < szLen; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.03) * Math.exp(-t * 3.1);
    const hiss = (Math.random() - 0.5) * env * 0.78;
    const highMod = (0.65 + 0.35 * Math.sin(2 * Math.PI * 38 * t)) * hiss;
    szArr[i] = Math.tanh(highMod * 1.6) * 0.90;
  }
  const pSizzle = path.join(workDir, 'sfx_sizzle_extinguish.wav');
  await writeWav(szArr, sr, pSizzle);
  map.sizzle_extinguish = pSizzle;

  // 4) Heavy Vapor Ignition BOOM + fiery roar tail!
  const bmLen = Math.floor(sr * 1.45);
  const bmArr = new Float32Array(bmLen);
  for (let i = 0; i < bmLen; i++) {
    const t = i / sr;
    const punchFreq = 148 * Math.exp(-t * 14) + 36;
    const punch = Math.sin(2 * Math.PI * punchFreq * t) * Math.exp(-t * 4.8) * 0.95;
    const roar = (Math.random() - 0.5) * Math.exp(-t * 2.5) * (0.72 + 0.28 * Math.sin(2 * Math.PI * 16 * t));
    const mid = Math.sin(2 * Math.PI * 82 * t) * Math.exp(-t * 3.6) * 0.36;
    bmArr[i] = Math.tanh((punch + roar + mid) * 1.65) * 0.96;
  }
  const pBoom = path.join(workDir, 'sfx_vapor_boom.wav');
  await writeWav(bmArr, sr, pBoom);
  map.vapor_boom = pBoom;

  return map;
}

// ============================================================================
// SCIENCE / FACTS CURIOSITY EXPLAINER BED (114 BPM — Zack D / Kurzgesagt vibe!)
// Warm sub-pulse + plucked marimba/kalimba melody + tick shaker + lush pad!
// ============================================================================

async function buildEpicActionBed(totalSec: number, outWav: string): Promise<void> {
  const sr = 44100;
  const totalFrames = Math.max(sr, Math.ceil(totalSec * sr));
  const buf = Buffer.allocUnsafe(44 + totalFrames * 4);

  const bpm = 114;
  const beatDur = 60 / bpm;
  // Intriguing Science/Facts progression: Dm -> Bb -> F -> C
  const chords = [
    { bass: 73.42, pluck: [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 329.63, 293.66], pad: [146.83, 220.0, 261.63] },
    { bass: 58.27, pluck: [233.08, 293.66, 349.23, 466.16, 349.23, 293.66, 261.63, 233.08], pad: [116.54, 174.61, 233.08] },
    { bass: 87.31, pluck: [261.63, 349.23, 440.0, 523.25, 440.0, 392.0, 349.23, 261.63], pad: [174.61, 220.0, 261.63] },
    { bass: 65.41, pluck: [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 246.94], pad: [130.81, 196.0, 261.63] },
  ];

  let rng = 24681357;
  const rand = () => {
    rng = (rng * 16807) % 2147483647;
    return (rng / 2147483647) * 2 - 1;
  };

  for (let i = 0; i < totalFrames; i++) {
    const t = i / sr;
    const barDur = beatDur * 4;
    const barIdx = Math.floor(t / barDur) % chords.length;
    const ch = chords[barIdx];

    const beatPhase = (t % beatDur) / beatDur;
    const beatInBar = Math.floor(t / beatDur) % 4;
    const kickFreq = 112 * Math.exp(-beatPhase * 15) + 46;
    const kickAmt = beatInBar === 0 ? 0.50 : beatInBar === 2 ? 0.36 : 0.16;
    const kick = Math.sin(2 * Math.PI * kickFreq * (t % beatDur)) * Math.exp(-beatPhase * 9.5) * kickAmt;

    const eighth = beatDur / 2;
    const sixteenth = beatDur / 4;
    const sPhase = (t % sixteenth) / sixteenth;
    const sIdx = Math.floor(t / sixteenth) % 8;
    const tickAmp = sIdx % 4 === 2 ? 0.14 : sIdx % 2 === 0 ? 0.08 : 0.045;
    const shaker = rand() * Math.exp(-sPhase * 26) * tickAmp;

    const ePhase = (t % eighth) / eighth;
    const eIdx = Math.floor(t / eighth) % 8;
    const pFreq = ch.pluck[eIdx];
    const pEnv = Math.exp(-ePhase * 7.8) * (1 - Math.exp(-ePhase * 85));
    const overtone = Math.sin(2 * Math.PI * pFreq * 2.0 * t) * 0.24 * Math.exp(-ePhase * 14);
    const sparkle = Math.sin(2 * Math.PI * pFreq * 3.0 * t) * 0.08 * Math.exp(-ePhase * 22);
    const pluckL = (Math.sin(2 * Math.PI * pFreq * t) * 0.72 + overtone + sparkle) * pEnv * 0.28;
    const pluckR = (Math.sin(2 * Math.PI * (pFreq * 1.004) * t) * 0.72 + overtone + sparkle) * pEnv * 0.28;

    const bassEnv = 0.65 + 0.35 * Math.sin(2 * Math.PI * (t / beatDur));
    const subBass = (Math.sin(2 * Math.PI * ch.bass * t) * 0.24 + Math.sin(2 * Math.PI * (ch.bass * 0.5) * t) * 0.16) * bassEnv;

    const barPos = (t % barDur) / barDur;
    const swell = 0.55 + 0.45 * Math.sin(barPos * Math.PI);
    const padL = (
      Math.sin(2 * Math.PI * ch.pad[0] * t) * 0.10 +
      Math.sin(2 * Math.PI * (ch.pad[1] * 0.998) * t) * 0.08 +
      Math.sin(2 * Math.PI * ch.pad[2] * t) * 0.05
    ) * swell;
    const padR = (
      Math.sin(2 * Math.PI * (ch.pad[0] * 1.003) * t) * 0.10 +
      Math.sin(2 * Math.PI * (ch.pad[1] * 1.002) * t) * 0.08 +
      Math.sin(2 * Math.PI * (ch.pad[2] * 0.997) * t) * 0.05
    ) * swell;

    const energy = 0.84 + 0.22 * Math.min(1, t / 18);
    const fadeIn = Math.min(1, t / 0.15);
    const fadeOut = Math.min(1, Math.max(0, (totalSec - t) / 1.15));
    const env = fadeIn * fadeOut * energy * 0.92;

    const l = Math.tanh((kick + shaker + pluckL + subBass + padL) * env);
    const r = Math.tanh((kick + shaker * 0.86 + pluckR + subBass + padR) * env);
    const off = 44 + i * 4;
    buf.writeInt16LE(Math.round(l * 32767), off);
    buf.writeInt16LE(Math.round(r * 32767), off + 2);
  }

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + totalFrames * 4, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(totalFrames * 4, 40);
  await fs.writeFile(outWav, buf);
}

function buildBeatHtml(params: {
  beat: PetrolBeat;
  threeBundleCode: string;
  antonFontUri: string;
  grainUri: string;
  renderWidth: number;
  renderHeight: number;
}): string {
  const { beat, threeBundleCode, antonFontUri, grainUri, renderWidth, renderHeight } = params;
  const chunks = buildCaptionChunks(beat.spokenText);
  const tagsHtml = beat.tags
    .map(
      (tg) => `
      <div class="moment-tag" id="${tg.id}" style="left:50%; top:${tg.topPx}px; background:${tg.bg}; color:${tg.fg};">
        ${escapeHtml(tg.text)}
        ${tg.stem === 'down' ? `<div class="stem-down" style="border-top-color:${tg.bg};"></div>` : ''}
      </div>`
    )
    .join('');

  return `<!doctype html><html><head><style>
    @font-face { font-family: 'PetrolAnton'; src: url('${antonFontUri}') format('truetype'); }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${SW}px; height: ${SH}px; overflow: hidden;
      background: #0c1017; color: #FFFFFF;
      font-family: 'PetrolAnton', Impact, 'Arial Black', sans-serif;
    }
    .bg {
      position: absolute; inset: 0;
      background: radial-gradient(ellipse at 50% 42%, #2b1d1c 0%, #12151e 58%, #070a0f 100%);
    }
    #threeCanvas { position: absolute; left: 0; top: 0; width: ${SW}px; height: ${SH}px; z-index: 15; }
    .vig {
      position: absolute; inset: 0; z-index: 30; pointer-events: none;
      background: linear-gradient(180deg, rgba(6,9,14,0.48) 0%, rgba(6,9,14,0) 18%, rgba(6,9,14,0) 74%, rgba(6,9,14,0.78) 100%);
    }
    .grain {
      position: absolute; inset: 0; z-index: 35; pointer-events: none;
      background: url('${grainUri}') repeat; background-size: 540px 540px; opacity: 0.045;
    }
    .moment-tag {
      position: absolute; z-index: 50;
      padding: 16px 38px; border-radius: 10px;
      font-family: 'PetrolAnton', Impact, sans-serif;
      font-size: 62px; letter-spacing: 2px; line-height: 1;
      box-shadow: 0 18px 42px rgba(0,0,0,0.82);
      white-space: nowrap; opacity: 0;
      transform-origin: center center;
    }
    .stem-down {
      position: absolute; left: 50%; bottom: -16px; transform: translateX(-50%);
      width: 0; height: 0;
      border-left: 16px solid transparent; border-right: 16px solid transparent;
      border-top: 17px solid #fff;
    }
    .caption-dock {
      position: absolute; left: 56px; right: 56px; bottom: 215px; z-index: 70;
      text-align: center; pointer-events: none;
    }
    .caption-line {
      display: inline-block; max-width: 960px;
      font-family: 'Inter', 'Arial Black', sans-serif; font-weight: 900;
      font-size: 50px; line-height: 1.24; color: #FFFFFF;
      -webkit-text-stroke: 8px rgba(6, 9, 14, 0.94);
      paint-order: stroke fill;
      text-shadow: 0 8px 24px rgba(0,0,0,0.96);
    }
    .caption-word { display: inline-block; margin: 0 9px; }
    .caption-active {
      color: #FACC15;
      transform: scale(1.06);
      text-shadow: 0 0 24px rgba(250,204,21,0.52), 0 8px 24px rgba(0,0,0,0.98);
    }
  </style></head><body>
    <div class="bg"></div>
    <canvas id="threeCanvas" width="${renderWidth}" height="${renderHeight}"></canvas>
    <div class="vig"></div>
    <div class="grain"></div>
    ${tagsHtml}
    <div class="caption-dock"><div class="caption-line" id="captionLine"></div></div>
    <script>${threeBundleCode}</script>
    <script>
      if (window.__initPetrol3D) window.__initPetrol3D(${JSON.stringify(beat.mode)}, ${renderWidth}, ${renderHeight});
      const __easeBack = (x) => { const t = Math.max(0, Math.min(1, x)); return 1 + 2.65 * Math.pow(t - 1, 3) + 1.65 * Math.pow(t - 1, 2); };
      const __chunks = ${JSON.stringify(chunks)};
      const __tags = ${JSON.stringify(beat.tags)};

      window.__setFrameTime = (t, dur) => {
        const p = Math.min(0.999, Math.max(0, t / Math.max(0.4, dur)));
        if (window.__renderPetrolFrame) window.__renderPetrolFrame(t, dur);

        for (const tg of __tags) {
          const el = document.getElementById(tg.id);
          if (!el) continue;
          if (p < tg.startFrac || p > tg.endFrac) {
            el.style.opacity = '0';
          } else {
            const enter = Math.min(1, (p - tg.startFrac) / 0.06);
            const exit = Math.min(1, (tg.endFrac - p) / 0.06);
            const sc = 0.72 + 0.28 * __easeBack(enter);
            el.style.opacity = String(Math.min(enter, exit));
            el.style.transform = 'translateX(-50%) scale(' + sc.toFixed(3) + ')';
          }
        }

        const cap = document.getElementById('captionLine');
        if (cap && __chunks.length > 0) {
          let active = __chunks[__chunks.length - 1];
          for (const ch of __chunks) { if (p >= ch.startFrac && p <= ch.endFrac) { active = ch; break; } }
          const words = active.text.split(' ');
          const lp = Math.max(0, Math.min(1, (p - active.startFrac) / Math.max(0.01, active.endFrac - active.startFrac)));
          const focusIdx = Math.min(words.length - 1, Math.floor(lp * words.length));
          cap.innerHTML = words.map((w, i) => '<span class="caption-word ' + (i === focusIdx ? 'caption-active' : '') + '">' + w + '</span>').join(' ');
        }
      };
    </script>
  </body></html>`;
}

export async function producePetrolShort(params: {
  job: ProductionJob;
  outputDir: string;
  workDir: string;
  updateJob: (progress: number, stage: string, message?: string) => void;
}): Promise<{
  videoUrl: string;
  thumbnailUrl: string;
  downloadName: string;
  probe: ProbeResult;
}> {
  const { job, outputDir, workDir, updateJob } = params;
  await fs.mkdir(workDir, { recursive: true });

  updateJob(6, '3D Engine', 'Bundling Unreal-style PBR 3D biker & petrol tank cutaway...');
  const built = await esbuild.build({
    entryPoints: [path.resolve(process.cwd(), 'server', 'petrol3dClient.ts')],
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
    platform: 'browser',
    target: 'es2022',
  });
  const threeBundleCode = built.outputFiles[0].text;

  const assetsRoot = path.resolve(process.cwd(), MAYANK_SHORTS_LOCKED_SPEC.assetsRoot);
  const [grainUri, antonFontUri] = await Promise.all([
    fileToDataUri(path.join(assetsRoot, 'textures', 'grain.png'), 'image/png'),
    fileToDataUri(path.join(assetsRoot, 'fonts', 'Anton-Regular.ttf'), 'font/ttf'),
  ]);

  const sfxWavMap: Record<string, string> = await buildPetrolFoleySfx(workDir);
  for (const [key, fname] of Object.entries(MAYANK_SHORTS_LOCKED_SPEC.sfxMap)) {
    const srcPath = path.join(assetsRoot, 'sfx', fname);
    const normPath = path.join(workDir, `sfx_${key}.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', srcPath, '-af', 'volume=0.88,afade=t=in:st=0:d=0.01', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', normPath]);
    sfxWavMap[key] = normPath;
  }

  updateJob(16, 'AI Studio Voice', `Synthesizing ${PETROL_BEATS.length} AI Studio Gemini TTS narration beats...`);
  const rawWavs: string[] = [];
  const rawDurs: number[] = [];
  for (let i = 0; i < PETROL_BEATS.length; i++) {
    const { buf, fromCache } = await synthesizeUniformBaritoneWav(PETROL_BEATS[i].spokenText);
    const rawPath = path.join(workDir, `vo_raw_${i}.wav`);
    await fs.writeFile(rawPath, buf);
    rawWavs.push(rawPath);
    rawDurs.push((await probeMedia(rawPath)).durationSec);
    updateJob(16 + Math.round(((i + 1) / PETROL_BEATS.length) * 18), 'AI Studio Voice', `Voice beat ${i + 1}/${PETROL_BEATS.length} ready (${rawDurs[i].toFixed(1)}s)`);
    if (!fromCache && i < PETROL_BEATS.length - 1) await new Promise((r) => setTimeout(r, 250));
  }

  const beatPauseSec = 0.14;
  const endPauseSec = 0.42;
  const gapsTotal = beatPauseSec * (PETROL_BEATS.length - 1) + endPauseSec;
  const rawSum = rawDurs.reduce((a, b) => a + b, 0);
  let tempo = 1.15;
  if (rawSum / tempo + gapsTotal > 48.0) tempo = Math.min(1.26, rawSum / (45.0 - gapsTotal));
  else if (rawSum / tempo + gapsTotal < 34.0) tempo = Math.max(0.98, rawSum / (37.0 - gapsTotal));

  const normWavs: string[] = [];
  const timings: Array<{ startSec: number; exactFrames: number; cutDurSec: number; beat: PetrolBeat }> = [];
  let frameCursor = 0;
  for (let i = 0; i < PETROL_BEATS.length; i++) {
    const nw = path.join(workDir, `vo_norm_${i}.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawWavs[i], '-af', `atempo=${tempo.toFixed(3)}`, '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', nw]);
    const dur = (await probeMedia(nw)).durationSec;
    normWavs.push(nw);
    const desired = dur + (i === PETROL_BEATS.length - 1 ? endPauseSec : beatPauseSec);
    const exactFrames = Math.max(30, Math.round(desired * FPS));
    timings.push({ startSec: frameCursor / FPS, exactFrames, cutDurSec: exactFrames / FPS, beat: PETROL_BEATS[i] });
    frameCursor += exactFrames;
  }

  const totalDurSec = frameCursor / FPS;
  updateJob(40, 'Epic Audio Master', `Mastering ${totalDurSec.toFixed(1)}s epic 118 BPM cinematic music + match/vapor Foley (-14 LUFS)...`);

  const voiceInputs = timings.map((t, idx) => ({ path: normWavs[idx], startSec: t.startSec, gain: 1.85 }));
  const sfxInputs: Array<{ path: string; startSec: number; gain: number }> = [];
  timings.forEach((t) => {
    for (const cue of t.beat.sfxCues) {
      if (!sfxWavMap[cue.kind]) continue;
      sfxInputs.push({ path: sfxWavMap[cue.kind], startSec: Math.max(0, t.startSec + cue.offsetFrac * t.cutDurSec), gain: cue.gain ?? 0.85 });
    }
  });

  const voiceTrackWav = path.join(workDir, 'voice_track.wav');
  const sfxTrackWav = path.join(workDir, 'sfx_track.wav');
  const musicWav = path.join(workDir, 'music_epic.wav');
  const rawMixedWav = path.join(workDir, 'raw_mixed.wav');
  const finalAudioWav = path.join(workDir, 'final_lufs14.wav');

  await assembleStereoPcmTrack(voiceInputs, totalDurSec, voiceTrackWav);
  await assembleStereoPcmTrack(sfxInputs, totalDurSec, sfxTrackWav);
  await buildEpicActionBed(totalDurSec, musicWav);

  const mixFilter =
    '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.92[mus];' +
    '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=3[vsc1][vsc2][vmix];' +
    '[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.96[sfx];' +
    '[mus][vsc1]sidechaincompress=threshold=0.036:ratio=2.0:attack=16:release=220[mus_duck];' +
    '[sfx][vsc2]sidechaincompress=threshold=0.030:ratio=2.0:attack=10:release=150[sfx_duck];' +
    '[mus_duck][vmix][sfx_duck]amix=inputs=3:duration=first:dropout_transition=1:normalize=0,alimiter=limit=0.96[outa]';

  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', musicWav, '-i', voiceTrackWav, '-i', sfxTrackWav, '-filter_complex', mixFilter, '-map', '[outa]', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', rawMixedWav]);
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawMixedWav, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=7', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', finalAudioWav]);

  const safeSlug = `petrol-short-${job.id}`;
  const finalFilename = `${safeSlug}.mp4`;
  const thumbFilename = `${safeSlug}-thumb.jpg`;
  const finalOutPath = path.join(outputDir, finalFilename);
  const thumbOutPath = path.join(outputDir, thumbFilename);

  // Normalize Gemini high-CTR cover thumbnail to exact 1080x1920 JPEG (ONLY embedded as attached_pic!)
  updateJob(48, 'Gemini Cover Art', 'Preparing 1080x1920 Gemini high-CTR attached cover thumbnail...');
  await runCmd('ffmpeg', [
    '-y', '-i', GEMINI_THUMB_SOURCE,
    '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920',
    '-q:v', '2',
    thumbOutPath,
  ]);

  const browser: Browser = await chromium.launch({
    executablePath: '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--renderer-process-limit=1', '--js-flags=--max-old-space-size=256'],
  });

  try {
    const cutsDir = path.join(workDir, 'cuts');
    await fs.mkdir(cutsDir, { recursive: true });
    const cutFiles: string[] = [];

    for (let i = 0; i < timings.length; i++) {
      const seg = timings[i];
      const { beat, exactFrames, cutDurSec } = seg;
      updateJob(52 + Math.round((i / timings.length) * 38), '3D Motion Render', `Rendering 1080p Beat ${i + 1}/${timings.length}: ${beat.mode}...`);
      const cutMp4 = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.mp4`);
      const page = await browser.newPage({ viewport: { width: SW, height: SH }, deviceScaleFactor: 1 });
      try {
        await page.setContent(buildBeatHtml({ beat, threeBundleCode, antonFontUri, grainUri, renderWidth: 540, renderHeight: 960 }), { waitUntil: 'load' });
        await page.evaluate(async () => {
          if (document.fonts && document.fonts.ready) await document.fonts.ready;
        });

        await new Promise<void>((resolve, reject) => {
          const ff = spawn('ffmpeg', [
            '-y', '-threads', '1',
            '-framerate', String(FPS), '-f', 'image2pipe', '-vcodec', 'mjpeg', '-i', 'pipe:0',
            '-vf', 'setsar=1,format=yuv420p',
            '-frames:v', String(exactFrames),
            '-r', String(FPS),
            '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '16',
            '-video_track_timescale', '30000',
            ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
            cutMp4,
          ]);
          let stderr = '';
          ff.stderr.on('data', (d) => { stderr += String(d); });
          ff.on('error', reject);
          ff.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`Petrol beat ${i} encode failed (${code}): ${stderr.slice(-300)}`));
          });

          (async () => {
            try {
              for (let f = 0; f < exactFrames; f++) {
                await page.evaluate(
                  ({ t, d }) => {
                    const w = window as unknown as { __setFrameTime?: (t: number, d: number) => void };
                    if (w.__setFrameTime) w.__setFrameTime(t, d);
                  },
                  { t: f / FPS, d: cutDurSec }
                );
                const shot = await page.screenshot({ type: 'jpeg', quality: 88 });
                if (!ff.stdin.write(shot)) await new Promise<void>((r) => ff.stdin.once('drain', r));
              }
              ff.stdin.end();
            } catch (err) {
              ff.kill('SIGKILL');
              reject(err);
            }
          })();
        });
        await page.evaluate(() => {
          const w = window as unknown as { __disposePetrol3D?: () => void };
          if (w.__disposePetrol3D) w.__disposePetrol3D();
        }).catch(() => {});
        const cutProbe = await probeMedia(cutMp4);
        if (cutProbe.durationSec <= 0.5) throw new Error(`Cut ${i} invalid duration`);
      } finally {
        await page.close().catch(() => {});
      }
      cutFiles.push(cutMp4);
    }

    updateJob(93, 'Final Mux', 'Muxing 1080x1920 H.264 + AAC -14 LUFS + hidden attached_pic Gemini cover...');
    const concatList = path.join(workDir, 'concat.txt');
    await fs.writeFile(concatList, cutFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');
    const vidOnly = path.join(workDir, 'video_only.mp4');
    await runCmd('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', concatList, '-i', finalAudioWav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', vidOnly], 120000);
    await runCmd('ffmpeg', ['-y', '-i', vidOnly, '-i', thumbOutPath, '-map', '0:v:0', '-map', '0:a:0', '-map', '1:v:0', '-c:v:0', 'copy', '-c:a:0', 'copy', '-c:v:1', 'mjpeg', '-disposition:v:1', 'attached_pic', '-movflags', '+faststart', finalOutPath], 120000);

    const probe = await probeMedia(finalOutPath);
    if (probe.videoCodec !== 'h264' || probe.audioCodec !== 'aac' || probe.width !== 1080 || probe.height !== 1920) {
      throw new Error(`Petrol Short FFprobe check failed: ${JSON.stringify(probe)}`);
    }

    await saveProjectCheckpoint({
      jobId: job.id,
      topic: job.title,
      categoryName: job.categoryName,
      format: '9:16',
      targetDurationLabel: `${probe.durationSec.toFixed(0)} seconds`,
      routeEndpoint: '/api/render-petrol-short',
      status: 'completed',
      progress: 100,
      stage: 'Verified & Ready',
      completedSteps: ['3d_bundle_ready', 'gemini_thumbnail_attached', 'ai_studio_voice_ready', 'epic_audio_mastered', 'final_mp4_verified'],
      nextStep: 'Completed',
      beatCount: PETROL_BEATS.length,
      completedBeats: PETROL_BEATS.map((_, i) => i),
      workDir,
      seoPack: PETROL_SEO_PACK,
      videoUrl: `/outputs/${finalFilename}`,
      thumbnailUrl: `/outputs/${thumbFilename}`,
      downloadName: finalFilename,
      durationSec: probe.durationSec,
      updatedAt: new Date().toISOString(),
    });

    updateJob(100, 'Verified & Ready', `Rendered ${probe.durationSec.toFixed(1)}s 1080x1920 Petrol Tank Matchstick Short.`);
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
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
