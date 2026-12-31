import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { chromium, type Browser } from 'playwright';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import { assembleStereoPcmTrack, synthesizeUniformBaritoneWav } from './fakeGuruRenderer.ts';
import { probeMedia, runCmd } from './media.ts';
import { MAYANK_SHORTS_LOCKED_SPEC, MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { TrainSceneMode } from './train3dClient.ts';
import type { ProbeResult, ProductionJob } from './types.ts';

const SW = 1080;
const SH = 1920;
const FPS = 20;

const GEMINI_THUMB_SOURCE = path.resolve(
  process.cwd(),
  'src',
  'assets',
  'images',
  'train_trap_thumb_v1_1797690067941.jpg'
);

const CUTE_KITTEN_SOURCE = path.resolve(
  process.cwd(),
  'src',
  'assets',
  'images',
  'cute_kitten_cta_v1_1797690068717.jpg'
);

export const TRAIN_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'Trapped On Track? Do THIS! 🚆😱',
    'Train Aaye Aur Pair Phans Jaye? 😨',
    'Don’t Pull Up! Track Survival ⚡',
    'Patri Mein Phans Jao To? 😱🚆',
  ],
  description:
    'Socho agar tum train ki patri mein phans jao aur samne se tez train aa jaye — to kya upar kheenchna sahi hai ya kuch aur?\n\n1️⃣ Switch rail ka V-gap lohe ke vise ki tarah joota lock kar deta hai.\n2️⃣ Train ki speed aur heavy wheel flange usi patli groove par guzarte hain.\n3️⃣ Sahi move: upar mat kheencho — joota chhod kar pair bahar nikaalo aur turant safe side jump maro!\n\nAgar achanak train samne aa jaye, to aap pehle kya karoge? Comment mein zaroor batana! 👇\n\n#TrainSafety #3DCutaway #SurvivalFacts #Shorts',
  tags: 'train ki patri mein phans jao to kya hoga, foot stuck in train track escape, railway switch gap trap, train survival tips urdu, 3d cutaway shorts',
  hashtags: ['#TrainSafety', '#SurvivalFacts', '#3DCutaway', '#Shorts'],
  pinnedComment: 'Agar achanak train samne aa jaye aur pair phans jaye, to aap pehle kya karoge? Comment mein zaroor batana! 👇',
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

interface TrainBeat {
  id: string;
  mode: TrainSceneMode | 'cute_kitten_cta';
  spokenText: string;
  tags: MomentTag[];
  sfxCues: Array<{ kind: string; offsetFrac: number; gain?: number }>;
  showSubButton?: boolean;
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

// NO "Dosto" at opening! Direct "Socho agar..." hook + pure Foley SFX + emotional cute-kitten subscribe CTA!
const TRAIN_BEATS: TrainBeat[] = [
  {
    id: 'trn_01_hook',
    mode: 'hook_trapped',
    spokenText:
      'Socho agar tum train ki patri mein phans jao aur samne se tez train aa jaye, to tumhare saath kya hoga? Chalo dekhte hain!',
    tags: [
      { id: 't_trap', text: 'TRAPPED!', bg: '#E11D48', fg: '#FFFFFF', topPx: 350, startFrac: 0.24, endFrac: 0.88, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'rail_hum', offsetFrac: 0.0, gain: 0.65 },
      { kind: 'metal_vise_clack', offsetFrac: 0.14, gain: 0.92 },
      { kind: 'train_horn', offsetFrac: 0.42, gain: 0.88 },
    ],
  },
  {
    id: 'trn_02_wedge',
    mode: 'wedge_macro',
    spokenText:
      'Jab joota switch rail ke is V-shaped gap mein phans jata hai, to upar kheenchne se woh aur zyada tight lock ho jata hai — bilkul ek lohe ke vise ki tarah!',
    tags: [
      { id: 't_vise', text: 'STEEL VISE', bg: '#F59E0B', fg: '#090B0E', topPx: 345, startFrac: 0.16, endFrac: 0.56, stem: 'down' },
      { id: 't_nopull', text: "DON'T PULL!", bg: '#E11D48', fg: '#FFFFFF', topPx: 345, startFrac: 0.60, endFrac: 0.94, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'rail_hum', offsetFrac: 0.0, gain: 0.55 },
      { kind: 'metal_vise_clack', offsetFrac: 0.26, gain: 0.95 },
      { kind: 'heartbeat_thump', offsetFrac: 0.55, gain: 0.90 },
      { kind: 'heartbeat_thump', offsetFrac: 0.80, gain: 0.90 },
    ],
  },
  {
    id: 'trn_03_rush',
    mode: 'train_rush',
    spokenText:
      'Samne se aati train ki awaaz se pehle patri kaanpne lagti hai, aur uske heavy steel wheels isi patli groove ke upar se guzarte hain!',
    tags: [
      { id: 't_danger', text: 'DANGER ZONE', bg: '#E11D48', fg: '#FFFFFF', topPx: 345, startFrac: 0.20, endFrac: 0.86, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'train_horn', offsetFrac: 0.08, gain: 0.96 },
      { kind: 'heartbeat_thump', offsetFrac: 0.22, gain: 0.94 },
      { kind: 'train_rush', offsetFrac: 0.34, gain: 0.98 },
      { kind: 'heartbeat_thump', offsetFrac: 0.72, gain: 0.96 },
    ],
  },
  {
    id: 'trn_04_escape',
    mode: 'escape_physics',
    spokenText:
      'Isi liye seedha upar mat kheencho! Turant apna joota chhod kar pair bahar nikaalo aur sidha patri se bahar safe side par jump mar do!',
    tags: [
      { id: 't_slip', text: 'SLIP SHOE!', bg: '#00B8FF', fg: '#04121C', topPx: 345, startFrac: 0.14, endFrac: 0.50, stem: 'none' },
      { id: 't_safe', text: 'SAFE JUMP!', bg: '#22C55E', fg: '#041C0F', topPx: 345, startFrac: 0.54, endFrac: 0.94, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'shoe_pop_slip', offsetFrac: 0.24, gain: 0.95 },
      { kind: 'thud', offsetFrac: 0.54, gain: 0.90 },
      { kind: 'train_rush', offsetFrac: 0.48, gain: 0.98 },
    ],
  },
  {
    id: 'trn_05_kitten_cta',
    mode: 'cute_kitten_cta',
    spokenText:
      'Agar train samne aa jaye aur aapka pair phans jaye, to aap pehle kya karoge? Comment mein zaroor batana — aur is pyare se bache ke liye ek subscribe zaroor kar dena!',
    tags: [],
    showSubButton: true,
    sfxCues: [
      { kind: 'kitten_meow_chime', offsetFrac: 0.46, gain: 0.85 },
      { kind: 'button_click', offsetFrac: 0.72, gain: 0.96 },
      { kind: 'ding', offsetFrac: 0.75, gain: 0.90 },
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

// Heavy Documentary Railway Foley SFX (ZERO musical backing track!)
async function buildTrainFoleySfx(workDir: string): Promise<Record<string, string>> {
  const sr = 44100;
  const map: Record<string, string> = {};

  // 1) Eerie vibrating metallic rail hum / track singing ambience (4.5s)
  const rhLen = Math.floor(sr * 4.5);
  const rhArr = new Float32Array(rhLen);
  for (let i = 0; i < rhLen; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.4) * Math.min(1, (4.5 - t) / 0.5);
    const hum =
      Math.sin(2 * Math.PI * 112 * t) * 0.25 +
      Math.sin(2 * Math.PI * 224.8 * t) * 0.14 +
      Math.sin(2 * Math.PI * 338 * t + Math.sin(t * 7) * 0.3) * 0.08 +
      (Math.random() - 0.5) * 0.03;
    rhArr[i] = Math.tanh(hum * env * 1.1) * 0.42;
  }
  const pRh = path.join(workDir, 'sfx_rail_hum.wav');
  await writeWav(rhArr, sr, pRh);
  map.rail_hum = pRh;

  // 2) Deep Dual-Chord Diesel Locomotive Air Horn (1.8s)
  const hornLen = Math.floor(sr * 1.8);
  const hornArr = new Float32Array(hornLen);
  for (let i = 0; i < hornLen; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.08) * Math.min(1, (1.8 - t) / 0.35);
    const f1 = 277.2; // C#4
    const f2 = 349.2; // F4
    const f3 = 415.3; // G#4
    const raw =
      (Math.sin(2 * Math.PI * f1 * t) + 0.5 * Math.sin(4 * Math.PI * f1 * t)) * 0.34 +
      (Math.sin(2 * Math.PI * f2 * t) + 0.4 * Math.sin(4 * Math.PI * f2 * t)) * 0.30 +
      Math.sin(2 * Math.PI * f3 * t) * 0.22 +
      (Math.random() - 0.5) * 0.06;
    hornArr[i] = Math.tanh(raw * env * 1.35) * 0.72;
  }
  const pHorn = path.join(workDir, 'sfx_train_horn.wav');
  await writeWav(hornArr, sr, pHorn);
  map.train_horn = pHorn;

  // 3) Massive Doppler Locomotive Rush + Steel Clatter (2.6s)
  const trLen = Math.floor(sr * 2.6);
  const trArr = new Float32Array(trLen);
  for (let i = 0; i < trLen; i++) {
    const t = i / sr;
    const env = Math.pow(Math.sin((t / 2.6) * Math.PI), 0.75);
    const rumble = Math.sin(2 * Math.PI * (52 + Math.sin(t * 11) * 8) * t) * 0.55;
    const wind = (Math.random() - 0.5) * 0.62;
    const clackPhase = t % 0.26;
    const clack = clackPhase < 0.04 ? Math.sin(2 * Math.PI * 620 * clackPhase) * Math.exp(-clackPhase * 85) * 0.45 : 0;
    trArr[i] = Math.tanh((rumble + wind + clack) * env * 1.25) * 0.85;
  }
  const pTr = path.join(workDir, 'sfx_train_rush.wav');
  await writeWav(trArr, sr, pTr);
  map.train_rush = pTr;

  // 4) Heavy Steel Vise Clack / Shoe Trap Wedge
  const mvLen = Math.floor(sr * 0.35);
  const mvArr = new Float32Array(mvLen);
  for (let i = 0; i < mvLen; i++) {
    const t = i / sr;
    const hit =
      Math.sin(2 * Math.PI * 420 * t) * Math.exp(-t * 32) * 0.6 +
      Math.sin(2 * Math.PI * 1480 * t) * Math.exp(-t * 48) * 0.4 +
      (Math.random() - 0.5) * Math.exp(-t * 28) * 0.45;
    mvArr[i] = Math.tanh(hit * 1.6) * 0.88;
  }
  const pMv = path.join(workDir, 'sfx_metal_vise_clack.wav');
  await writeWav(mvArr, sr, pMv);
  map.metal_vise_clack = pMv;

  // 5) Shoe Pop / Slip Free
  const spLen = Math.floor(sr * 0.32);
  const spArr = new Float32Array(spLen);
  for (let i = 0; i < spLen; i++) {
    const t = i / sr;
    const s =
      Math.sin(2 * Math.PI * (220 + t * 540) * t) * Math.exp(-t * 18) * 0.65 +
      (Math.random() - 0.5) * Math.exp(-t * 16) * 0.35;
    spArr[i] = Math.tanh(s * 1.5) * 0.86;
  }
  const pSp = path.join(workDir, 'sfx_shoe_pop_slip.wav');
  await writeWav(spArr, sr, pSp);
  map.shoe_pop_slip = pSp;

  // 6) Tense Double Heartbeat
  const hbLen = Math.floor(sr * 0.65);
  const hbArr = new Float32Array(hbLen);
  for (let i = 0; i < hbLen; i++) {
    const t = i / sr;
    const b1 = t < 0.18 ? Math.sin(2 * Math.PI * (64 - t * 90) * t) * Math.exp(-t * 20) * 0.95 : 0;
    const b2 = t >= 0.22 && t < 0.45 ? Math.sin(2 * Math.PI * (54 - (t - 0.22) * 70) * (t - 0.22)) * Math.exp(-(t - 0.22) * 22) * 0.78 : 0;
    hbArr[i] = Math.tanh((b1 + b2) * 1.45) * 0.92;
  }
  const pHb = path.join(workDir, 'sfx_heartbeat_thump.wav');
  await writeWav(hbArr, sr, pHb);
  map.heartbeat_thump = pHb;

  // 7) Gentle Cute Kitten Soft Chirp/Chime (for emotional animal CTA!)
  const kmLen = Math.floor(sr * 0.62);
  const kmArr = new Float32Array(kmLen);
  for (let i = 0; i < kmLen; i++) {
    const t = i / sr;
    const env = Math.sin(Math.min(1, t / 0.62) * Math.PI);
    const freq = 660 + Math.sin(t * 14) * 38 + (t < 0.26 ? t * 620 : -(t - 0.26) * 420);
    const tone =
      Math.sin(2 * Math.PI * freq * t) * 0.42 +
      Math.sin(4 * Math.PI * freq * t) * 0.14;
    kmArr[i] = Math.tanh(tone * env * 1.1) * 0.58;
  }
  const pKm = path.join(workDir, 'sfx_kitten_meow_chime.wav');
  await writeWav(kmArr, sr, pKm);
  map.kitten_meow_chime = pKm;

  // 8) Crisp Subscribe Mouse Button Click
  const bcLen = Math.floor(sr * 0.14);
  const bcArr = new Float32Array(bcLen);
  for (let i = 0; i < bcLen; i++) {
    const t = i / sr;
    const click =
      Math.sin(2 * Math.PI * 1650 * t) * Math.exp(-t * 130) * 0.9 +
      (Math.random() - 0.5) * Math.exp(-t * 140) * 0.4;
    bcArr[i] = Math.tanh(click * 1.6) * 0.92;
  }
  const pBc = path.join(workDir, 'sfx_button_click.wav');
  await writeWav(bcArr, sr, pBc);
  map.button_click = pBc;

  return map;
}

function buildBeatHtml(params: {
  beat: TrainBeat;
  threeBundleCode: string;
  antonFontUri: string;
  grainUri: string;
  kittenUri: string;
  renderWidth: number;
  renderHeight: number;
}): string {
  const { beat, threeBundleCode, antonFontUri, grainUri, kittenUri, renderWidth, renderHeight } = params;
  const chunks = buildCaptionChunks(beat.spokenText);
  const isKitten = beat.mode === 'cute_kitten_cta';

  const tagsHtml = beat.tags
    .map(
      (tg) => `
    <div id="${tg.id}" class="tag-badge" style="top:${tg.topPx}px;background:${tg.bg};color:${tg.fg};opacity:0;">
      <span>${tg.text}</span>
      ${tg.stem === 'down' ? `<div class="tag-stem" style="border-top-color:${tg.bg};"></div>` : ''}
    </div>`
    )
    .join('\n');

  const subWidgetHtml = beat.showSubButton
    ? `
    <div id="subWidget" class="sub-wrap" style="opacity:0;">
      <div id="subBtn" class="sub-btn">
        <span id="subBtnText">SUBSCRIBE</span>
        <span id="bellIcon" class="bell-icon">🔔</span>
      </div>
      <div id="kissBurst" class="kiss-burst">❤️</div>
      <svg id="cursorSvg" class="cursor-hand" viewBox="0 0 24 24" width="84" height="84">
        <path d="M5 3l14 9-6.5 1.8L10 21z" fill="#FFFFFF" stroke="#090D16" stroke-width="2" stroke-linejoin="round"/>
      </svg>
    </div>`
    : '';

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    @font-face { font-family: 'Anton'; src: url('${antonFontUri}') format('truetype'); }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: ${SW}px; height: ${SH}px; overflow: hidden; background: #0c0a09; position: relative; font-family: 'Anton', sans-serif; }
    #threeCanvas {
      position: absolute; left: 0; top: 0; width: ${SW}px; height: ${SH}px;
      display: ${isKitten ? 'none' : 'block'};
      z-index: 2;
    }
    #kittenBg {
      position: absolute; left: 0; top: 0; width: ${SW}px; height: ${SH}px;
      object-fit: cover;
      display: ${isKitten ? 'block' : 'none'};
      z-index: 2;
      transform-origin: 50% 52%;
    }
    .vig {
      position: absolute; inset: 0; z-index: 12; pointer-events: none;
      background: ${
        isKitten
          ? 'radial-gradient(circle at 50% 54%, transparent 38%, rgba(12,6,2,0.72) 100%), linear-gradient(180deg, rgba(10,6,2,0.52) 0%, transparent 28%, transparent 66%, rgba(8,4,2,0.82) 100%)'
          : 'radial-gradient(circle at 50% 48%, transparent 48%, rgba(12,8,4,0.58) 100%), linear-gradient(180deg, rgba(10,6,4,0.28) 0%, transparent 18%, transparent 74%, rgba(6,4,2,0.72) 100%)'
      };
    }
    .grain {
      position: absolute; inset: 0; z-index: 16; opacity: 0.035; pointer-events: none;
      background-image: url('${grainUri}'); background-repeat: repeat;
    }
    .tag-badge {
      position: absolute; left: 50%; transform: translateX(-50%) scale(0.75);
      padding: 12px 32px; border-radius: 14px;
      font-family: 'Anton', sans-serif; font-size: 56px; letter-spacing: 1.5px;
      z-index: 40; box-shadow: 0 12px 32px rgba(0,0,0,0.62);
      white-space: nowrap;
    }
    .tag-stem {
      position: absolute; left: 50%; bottom: -16px; transform: translateX(-50%);
      width: 0; height: 0; border-left: 16px solid transparent; border-right: 16px solid transparent;
      border-top: 18px solid #fff;
    }
    .sub-wrap {
      position: absolute; left: 50%; top: 300px; transform: translateX(-50%) scale(0.8);
      z-index: 55; width: 580px; height: 220px; display: flex; justify-content: center; align-items: center;
    }
    .sub-btn {
      display: flex; align-items: center; justify-content: center; gap: 20px;
      padding: 26px 56px; border-radius: 999px;
      background: #E11D48; color: #FFFFFF;
      font-family: 'Anton', sans-serif; font-size: 62px; letter-spacing: 2px;
      box-shadow: 0 16px 40px rgba(0,0,0,0.72), 0 0 36px rgba(225,29,72,0.52);
      white-space: nowrap;
    }
    .bell-icon { display: inline-block; font-size: 54px; transform-origin: top center; }
    .cursor-hand { position: absolute; left: 260px; top: 90px; filter: drop-shadow(0 6px 12px rgba(0,0,0,0.75)); }
    .kiss-burst {
      position: absolute; left: 50%; top: -20px; transform: translateX(-50%) scale(0);
      font-size: 84px; opacity: 0;
    }
    .caption-dock {
      position: absolute; left: 56px; right: 56px; bottom: 205px; z-index: 70;
      text-align: center; pointer-events: none;
    }
    .caption-line {
      display: inline-block; max-width: 960px;
      font-family: 'Inter', 'Arial Black', sans-serif; font-weight: 900;
      font-size: 50px; line-height: 1.24; color: #FFFFFF;
      -webkit-text-stroke: 8px rgba(8, 6, 4, 0.94);
      paint-order: stroke fill;
      text-shadow: 0 8px 24px rgba(0,0,0,0.96);
    }
    .caption-word { display: inline-block; margin: 0 9px; }
    .caption-active {
      color: #FACC15;
      transform: scale(1.06);
      text-shadow: 0 0 24px rgba(250,204,21,0.55), 0 8px 24px rgba(0,0,0,0.98);
    }
  </style></head><body>
    <canvas id="threeCanvas" width="${renderWidth}" height="${renderHeight}"></canvas>
    ${isKitten ? `<img id="kittenBg" src="${kittenUri}" />` : ''}
    <div class="vig"></div>
    <div class="grain"></div>
    ${tagsHtml}
    ${subWidgetHtml}
    <div class="caption-dock"><div class="caption-line" id="captionLine"></div></div>
    ${isKitten ? '' : `<script>${threeBundleCode}</script>`}
    <script>
      const __isKitten = ${JSON.stringify(isKitten)};
      if (!__isKitten && window.__initTrain3D) window.__initTrain3D(${JSON.stringify(beat.mode)}, ${renderWidth}, ${renderHeight});
      const __easeBack = (x) => { const t = Math.max(0, Math.min(1, x)); return 1 + 2.65 * Math.pow(t - 1, 3) + 1.65 * Math.pow(t - 1, 2); };
      const __chunks = ${JSON.stringify(chunks)};
      const __tags = ${JSON.stringify(beat.tags)};
      const __showSub = ${JSON.stringify(Boolean(beat.showSubButton))};

      window.__setFrameTime = (t, dur) => {
        const p = Math.min(0.999, Math.max(0, t / Math.max(0.4, dur)));
        if (__isKitten) {
          const kb = document.getElementById('kittenBg');
          if (kb) {
            const sc = 1.0 + p * 0.095;
            kb.style.transform = 'scale(' + sc.toFixed(4) + ')';
          }
        } else if (window.__renderTrainFrame) {
          window.__renderTrainFrame(t, dur);
        }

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

        if (__showSub) {
          const sw = document.getElementById('subWidget');
          const btn = document.getElementById('subBtn');
          const txt = document.getElementById('subBtnText');
          const cur = document.getElementById('cursorSvg');
          const bell = document.getElementById('bellIcon');
          const kiss = document.getElementById('kissBurst');
          if (sw && btn && txt && cur && bell && kiss) {
            if (p < 0.50) {
              sw.style.opacity = '0';
            } else {
              const enter = Math.min(1, (p - 0.50) / 0.07);
              sw.style.opacity = String(enter);
              const clicked = p >= 0.72;
              const pressScale = (p >= 0.70 && p < 0.76) ? 0.88 : (0.78 + 0.22 * __easeBack(enter));
              sw.style.transform = 'translateX(-50%) scale(' + pressScale.toFixed(3) + ')';

              const cp = Math.min(1, Math.max(0, (p - 0.54) / 0.16));
              cur.style.left = (390 - cp * 155).toFixed(1) + 'px';
              cur.style.top = (185 - cp * 125).toFixed(1) + 'px';

              if (clicked) {
                btn.style.background = '#1e293b';
                btn.style.boxShadow = '0 14px 36px rgba(0,0,0,0.72), 0 0 0 5px rgba(250,204,21,0.78)';
                txt.textContent = 'SUBSCRIBED';
                const ring = Math.sin((p - 0.72) * 58) * Math.max(0, 1 - (p - 0.72) * 3.5) * 28;
                bell.style.transform = 'rotate(' + ring.toFixed(1) + 'deg)';
                const kp = Math.min(1, (p - 0.72) / 0.22);
                kiss.style.opacity = String(Math.sin(kp * Math.PI));
                kiss.style.top = (-22 - kp * 115).toFixed(1) + 'px';
                kiss.style.transform = 'translateX(-50%) scale(' + (0.6 + kp * 0.95).toFixed(2) + ')';
              } else {
                btn.style.background = '#E11D48';
                txt.textContent = 'SUBSCRIBE';
                bell.style.transform = 'rotate(0deg)';
                kiss.style.opacity = '0';
              }
            }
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

export async function produceTrainShort(params: {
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

  updateJob(6, '3D Engine', 'Bundling realistic golden-dusk railway switch trap + locomotive 3D scene...');
  const built = await esbuild.build({
    entryPoints: [path.resolve(process.cwd(), 'server', 'train3dClient.ts')],
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
    platform: 'browser',
    target: 'es2022',
  });
  const threeBundleCode = built.outputFiles[0].text;

  const assetsRoot = path.resolve(process.cwd(), MAYANK_SHORTS_LOCKED_SPEC.assetsRoot);
  const [grainUri, antonFontUri, kittenUri] = await Promise.all([
    fileToDataUri(path.join(assetsRoot, 'textures', 'grain.png'), 'image/png'),
    fileToDataUri(path.join(assetsRoot, 'fonts', 'Anton-Regular.ttf'), 'font/ttf'),
    fileToDataUri(CUTE_KITTEN_SOURCE, 'image/jpeg'),
  ]);

  const sfxWavMap: Record<string, string> = await buildTrainFoleySfx(workDir);
  for (const [key, fname] of Object.entries(MAYANK_SHORTS_LOCKED_SPEC.sfxMap)) {
    const srcPath = path.join(assetsRoot, 'sfx', fname);
    const normPath = path.join(workDir, `sfx_${key}.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', srcPath, '-af', 'volume=0.88,afade=t=in:st=0:d=0.01', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', normPath]);
    sfxWavMap[key] = normPath;
  }

  updateJob(16, 'AI Studio Voice', `Synthesizing ${TRAIN_BEATS.length} uniform Gemini Charon narration beats...`);
  const rawWavs: string[] = [];
  const rawDurs: number[] = [];
  for (let i = 0; i < TRAIN_BEATS.length; i++) {
    const { buf, fromCache } = await synthesizeUniformBaritoneWav(TRAIN_BEATS[i].spokenText);
    const rawPath = path.join(workDir, `vo_raw_${i}.wav`);
    await fs.writeFile(rawPath, buf);
    rawWavs.push(rawPath);
    rawDurs.push((await probeMedia(rawPath)).durationSec);
    updateJob(16 + Math.round(((i + 1) / TRAIN_BEATS.length) * 18), 'AI Studio Voice', `Voice beat ${i + 1}/${TRAIN_BEATS.length} ready (${rawDurs[i].toFixed(1)}s)`);
    if (!fromCache && i < TRAIN_BEATS.length - 1) await new Promise((r) => setTimeout(r, 250));
  }

  const beatPauseSec = 0.14;
  const endPauseSec = 0.50;
  const gapsTotal = beatPauseSec * (TRAIN_BEATS.length - 1) + endPauseSec;
  const rawSum = rawDurs.reduce((a, b) => a + b, 0);
  let tempo = 1.15;
  if (rawSum / tempo + gapsTotal > 45.0) tempo = Math.min(1.26, rawSum / (42.0 - gapsTotal));
  else if (rawSum / tempo + gapsTotal < 33.0) tempo = Math.max(0.98, rawSum / (36.0 - gapsTotal));

  const normWavs: string[] = [];
  const timings: Array<{ startSec: number; exactFrames: number; cutDurSec: number; beat: TrainBeat }> = [];
  let frameCursor = 0;
  for (let i = 0; i < TRAIN_BEATS.length; i++) {
    const nw = path.join(workDir, `vo_norm_${i}.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawWavs[i], '-af', `atempo=${tempo.toFixed(3)}`, '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', nw]);
    const dur = (await probeMedia(nw)).durationSec;
    normWavs.push(nw);
    const desired = dur + (i === TRAIN_BEATS.length - 1 ? endPauseSec : beatPauseSec);
    const exactFrames = Math.max(30, Math.round(desired * FPS));
    timings.push({ startSec: frameCursor / FPS, exactFrames, cutDurSec: exactFrames / FPS, beat: TRAIN_BEATS[i] });
    frameCursor += exactFrames;
  }

  const totalDurSec = frameCursor / FPS;
  updateJob(40, 'SFX Audio Master', `Mastering ${totalDurSec.toFixed(1)}s PURE VOICE + RAILWAY FOLEY SFX (NO MUSIC, -14 LUFS, +100ms cover sync)...`);

  const voiceInputs = timings.map((t, idx) => ({ path: normWavs[idx], startSec: t.startSec, gain: 1.88 }));
  const sfxInputs: Array<{ path: string; startSec: number; gain: number }> = [];
  timings.forEach((t) => {
    for (const cue of t.beat.sfxCues) {
      if (!sfxWavMap[cue.kind]) continue;
      sfxInputs.push({ path: sfxWavMap[cue.kind], startSec: Math.max(0, t.startSec + cue.offsetFrac * t.cutDurSec), gain: cue.gain ?? 0.85 });
    }
  });

  const voiceTrackWav = path.join(workDir, 'voice_track.wav');
  const sfxTrackWav = path.join(workDir, 'sfx_track.wav');
  const rawMixedWav = path.join(workDir, 'raw_nomusic.wav');
  const finalAudioWav = path.join(workDir, 'final_lufs14.wav');

  await assembleStereoPcmTrack(voiceInputs, totalDurSec, voiceTrackWav);
  await assembleStereoPcmTrack(sfxInputs, totalDurSec, sfxTrackWav);

  // ZERO background music! Pure Voice + Heavy Railway Foley SFX shifted +100ms to match 0.1s Gemini cover intro!
  const mixFilter =
    '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=2[vsc][vmix];' +
    '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.96[sfx];' +
    '[sfx][vsc]sidechaincompress=threshold=0.030:ratio=2.0:attack=10:release=150[sfx_duck];' +
    '[vmix][sfx_duck]amix=inputs=2:duration=first:dropout_transition=1:normalize=0,alimiter=limit=0.96,adelay=100|100[outa]';

  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', voiceTrackWav, '-i', sfxTrackWav, '-filter_complex', mixFilter, '-map', '[outa]', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', rawMixedWav]);
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawMixedWav, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=7', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', finalAudioWav]);

  const safeSlug = `train-short-${job.id}`;
  const finalFilename = `${safeSlug}.mp4`;
  const thumbFilename = `${safeSlug}-thumb.jpg`;
  const finalOutPath = path.join(outputDir, finalFilename);
  const thumbOutPath = path.join(outputDir, thumbFilename);

  updateJob(48, 'Gemini Cover Art', 'Preparing 1080x1920 Gemini cover thumbnail (0.1s start intro + attached_pic)...');
  await runCmd('ffmpeg', [
    '-y', '-i', GEMINI_THUMB_SOURCE,
    '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920',
    '-q:v', '2',
    thumbOutPath,
  ]);

  const browser: Browser = await chromium.launch({
    executablePath: '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader-webgl',
      '--enable-webgl',
      '--enable-unsafe-swiftshader',
      '--renderer-process-limit=1',
      '--js-flags=--max-old-space-size=256',
    ],
  });

  try {
    const cutsDir = path.join(workDir, 'cuts');
    await fs.mkdir(cutsDir, { recursive: true });
    const cutFiles: string[] = [];

    // 0.1s (2 frames @ 20fps) Gemini Cover Intro Cut FIRST so YouTube Shorts picks it up cleanly!
    const thumbCutMp4 = path.join(cutsDir, 'cut_cover.mp4');
    await runCmd('ffmpeg', [
      '-y', '-threads', '1',
      '-loop', '1', '-framerate', String(FPS), '-t', '0.1', '-i', thumbOutPath,
      '-vf', 'scale=1080:1920,setsar=1,format=yuv420p',
      '-frames:v', '2', '-r', String(FPS),
      '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '16',
      '-video_track_timescale', '30000',
      ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
      thumbCutMp4,
    ]);
    cutFiles.push(thumbCutMp4);

    for (let i = 0; i < timings.length; i++) {
      const seg = timings[i];
      const { beat, exactFrames, cutDurSec } = seg;
      updateJob(52 + Math.round((i / timings.length) * 38), '3D Motion Render', `Rendering 1080p Beat ${i + 1}/${timings.length}: ${beat.mode}...`);
      const cutMp4 = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.mp4`);
      const page = await browser.newPage({ viewport: { width: SW, height: SH }, deviceScaleFactor: 1 });
      try {
        await page.setContent(
          buildBeatHtml({
            beat,
            threeBundleCode,
            antonFontUri,
            grainUri,
            kittenUri,
            renderWidth: 540,
            renderHeight: 960,
          }),
          { waitUntil: 'load' }
        );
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
            else reject(new Error(`Train beat ${i} encode failed (${code}): ${stderr.slice(-300)}`));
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
                const jpg = await page.screenshot({ type: 'jpeg', quality: 88 });
                if (!ff.stdin.write(jpg)) {
                  await new Promise<void>((r) => ff.stdin.once('drain', r));
                }
              }
              ff.stdin.end();
            } catch (e) {
              ff.kill('SIGKILL');
              reject(e);
            }
          })();
        });

        cutFiles.push(cutMp4);
      } finally {
        await page.evaluate(() => {
          const w = window as unknown as { __disposeTrain3D?: () => void };
          if (w.__disposeTrain3D) w.__disposeTrain3D();
        }).catch(() => undefined);
        await page.close();
      }
    }

    updateJob(93, 'Final Mux', 'Encoding crisp 1080x1920 H.264 + AAC -14 LUFS + 0.1s cover intro + attached_pic...');
    const concatList = path.join(workDir, 'concat_cuts.txt');
    await fs.writeFile(concatList, cutFiles.map((f) => `file '${f}'`).join('\n'));
    const silentMp4 = path.join(workDir, 'silent_full.mp4');
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-f', 'concat', '-safe', '0', '-i', concatList, '-c', 'copy', silentMp4]);

    await runCmd('ffmpeg', [
      '-y', '-threads', '1',
      '-i', silentMp4,
      '-i', finalAudioWav,
      '-i', thumbOutPath,
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-map', '2:v:0',
      '-c:v:0', 'libx264', '-preset', 'fast', '-crf', '21', '-pix_fmt', 'yuv420p', '-r', String(FPS),
      ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
      '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-ac', '2',
      '-c:v:1', 'mjpeg', '-disposition:v:1', 'attached_pic',
      '-movflags', '+faststart',
      '-t', (totalDurSec + 0.1).toFixed(3),
      finalOutPath,
    ]);

    const probe = await probeMedia(finalOutPath);
    await saveProjectCheckpoint({
      jobId: job.id,
      topic: job.title,
      categoryName: job.categoryName,
      format: '9:16',
      targetDurationLabel: `${probe.durationSec.toFixed(0)} seconds`,
      routeEndpoint: '/api/render-train-short',
      status: 'completed',
      progress: 100,
      stage: 'Verified & Ready',
      completedSteps: ['3d_bundle_ready', 'gemini_thumbnail_attached', 'cute_kitten_cta_ready', 'pure_sfx_mastered', 'final_mp4_verified'],
      nextStep: 'Completed',
      beatCount: TRAIN_BEATS.length,
      completedBeats: TRAIN_BEATS.map((_, i) => i),
      workDir,
      seoPack: TRAIN_SEO_PACK,
      videoUrl: `/outputs/${finalFilename}`,
      thumbnailUrl: `/outputs/${thumbFilename}`,
      downloadName: finalFilename,
      durationSec: probe.durationSec,
      updatedAt: new Date().toISOString(),
    }).catch(() => undefined);

    updateJob(100, 'Verified & Ready', `Rendered ${probe.durationSec.toFixed(1)}s 1080x1920 Train Track Survival Short.`);
    return {
      videoUrl: `/outputs/${finalFilename}`,
      thumbnailUrl: `/outputs/${thumbFilename}`,
      downloadName: finalFilename,
      probe,
    };
  } finally {
    await browser.close();
  }
}
