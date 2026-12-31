import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { chromium, type Browser } from 'playwright';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import { assembleStereoPcmTrack, synthesizeUniformBaritoneWav } from './fakeGuruRenderer.ts';
import type { LockSceneMode } from './lock3dClient.ts';
import { probeMedia, runCmd } from './media.ts';
import { MAYANK_SHORTS_LOCKED_SPEC, MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { ProbeResult, ProductionJob } from './types.ts';

const SW = 1080;
const SH = 1920;
const FPS = 20;

const GEMINI_THUMB_SOURCE = path.resolve(
  process.cwd(),
  'src',
  'assets',
  'images',
  'lockpick_thumb_v1_1797618093102.jpg'
);

export const LOCK_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'Akhir Ek Patli Si Pin Mazboot Taala 3 Second Mein Kaise Khol Deti Hai? 🔓😱 #Shorts',
    'Taala Andar Se Itna Simple Hota Hai?! Real 3D Cutaway 🤯 #Shorts',
    'Key Ke Bina Taala Kaise Khulta Hai? (3D Secret) 🔐⚡ #Shorts',
    '3 Second Mein UNLOCK! Shear Line Ka Asli Khel 🔓🔥 #Shorts',
  ],
  description:
    'Akhir ek patli si pin itna mazboot lohe ka taala sirf 3 second mein kaise khol deti hai? Is Unreal-style 3D cutaway Short mein dekhiye:\n\n1️⃣ Key Pins & Driver Pins: Andar 5 spring-loaded brass/steel chambers hote hain.\n2️⃣ Shear Line: Jab tak har pin ek seedhi line par nahi aata, cylinder lock rehta hai.\n3️⃣ Tension + Pick: Halka pressure de kar har pin ek-ek kar ke set hoti hai… aur CLICK — taala khul jata hai!\n\nAap yeh video kis shehar ya mulk se dekh rahe ho? Comment mein zaroor batayein! 👇\n\n#Lockpicking #3DCutaway #Engineering #HowItWorks #Shorts #ScienceFacts',
  tags: 'taala kaise khulta hai, lockpicking 3d animation, pin tumbler lock cutaway, shear line secret, how locks work urdu, padlock 3d science shorts',
  hashtags: ['#Lockpicking', '#3DCutaway', '#HowItWorks', '#Shorts', '#Engineering'],
  pinnedComment: 'Aap yeh video kis shehar ya mulk se dekh rahe ho? Comment mein likhein! 👇',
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

interface LockBeat {
  id: string;
  mode: LockSceneMode;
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

// ZERO channel name anywhere! Exact "Akhir..." hook + Minimal badges + High-converting CTA!
const LOCK_BEATS: LockBeat[] = [
  {
    id: 'lock_01_hook',
    mode: 'hook',
    spokenText:
      'Akhir ek patli si pin itna mazboot lohe ka taala sirf teen second mein kaise khol deti hai? Chalo iske andar chal kar dekhte hain.',
    tags: [
      { id: 't_hook', text: '3 SECONDS?', bg: '#E11D48', fg: '#FFFFFF', topPx: 410, startFrac: 0.24, endFrac: 0.72, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'whoosh', offsetFrac: 0.01, gain: 0.80 },
      { kind: 'pick_slide', offsetFrac: 0.42, gain: 0.72 },
      { kind: 'pin_tick', offsetFrac: 0.56, gain: 0.75 },
      { kind: 'whoosh', offsetFrac: 0.78, gain: 0.65 },
    ],
  },
  {
    id: 'lock_02_key_xray',
    mode: 'key_xray',
    spokenText:
      'Asli key daalte hi ye neeche wale gold pins upar uthte hain… aur jab sab ke sab is ek seedhi line par aa jate hain, tabhi cylinder ghoom kar taala khol deta hai.',
    tags: [
      { id: 't_kp', text: 'KEY PINS', bg: '#FACC15', fg: '#090B0E', topPx: 390, startFrac: 0.16, endFrac: 0.48, stem: 'down' },
      { id: 't_sl', text: 'SHEAR LINE', bg: '#00B8FF', fg: '#04121C', topPx: 390, startFrac: 0.54, endFrac: 0.90, stem: 'down' },
    ],
    sfxCues: [
      { kind: 'pick_slide', offsetFrac: 0.08, gain: 0.78 },
      { kind: 'pin_tick', offsetFrac: 0.28, gain: 0.70 },
      { kind: 'pin_tick_hi', offsetFrac: 0.42, gain: 0.76 },
      { kind: 'lock_click_heavy', offsetFrac: 0.60, gain: 0.96 },
      { kind: 'ding', offsetFrac: 0.66, gain: 0.72 },
    ],
  },
  {
    id: 'lock_03_single_pick',
    mode: 'tension_pick',
    spokenText:
      'Lekin chor ke paas key nahi hoti! Is liye pehle ek chhota wrench daal kar halka pressure rakhte hain… aur phir ek patli pin se har ek chamber ko upar utha kar fasate jate hain.',
    tags: [
      { id: 't_ten', text: 'TENSION', bg: '#F97316', fg: '#FFFFFF', topPx: 390, startFrac: 0.18, endFrac: 0.48, stem: 'none' },
      { id: 't_pbp', text: 'PIN BY PIN', bg: '#00B8FF', fg: '#04121C', topPx: 390, startFrac: 0.54, endFrac: 0.90, stem: 'down' },
    ],
    sfxCues: [
      { kind: 'pick_slide', offsetFrac: 0.10, gain: 0.68 },
      { kind: 'pin_tick', offsetFrac: 0.22, gain: 0.85 },
      { kind: 'pin_tick_hi', offsetFrac: 0.43, gain: 0.88 },
      { kind: 'pin_tick_hi', offsetFrac: 0.64, gain: 0.92 },
      { kind: 'pin_tick_hi', offsetFrac: 0.85, gain: 0.95 },
      { kind: 'riser', offsetFrac: 0.72, gain: 0.65 },
    ],
  },
  {
    id: 'lock_04_pop_open',
    mode: 'pop_open',
    spokenText:
      'Jaise hi aakhri pin is line par set hoti hai… click! Cylinder free ho jata hai aur taala turant khul jata hai!',
    tags: [
      { id: 't_clk', text: 'CLICK!', bg: '#3BE07A', fg: '#041C0F', topPx: 380, startFrac: 0.34, endFrac: 0.60, stem: 'none' },
      { id: 't_unl', text: 'UNLOCKED', bg: '#FACC15', fg: '#090B0E', topPx: 380, startFrac: 0.62, endFrac: 0.95, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'pin_tick_hi', offsetFrac: 0.24, gain: 0.85 },
      { kind: 'lock_click_heavy', offsetFrac: 0.36, gain: 1.0 },
      { kind: 'shackle_pop', offsetFrac: 0.44, gain: 1.0 },
      { kind: 'thud', offsetFrac: 0.45, gain: 0.82 },
      { kind: 'ding', offsetFrac: 0.56, gain: 0.88 },
    ],
  },
  {
    id: 'lock_05_cta',
    mode: 'cta_loop',
    spokenText:
      'Aap yeh video kis shehar ya mulk se dekh rahe ho? Comment mein zaroor likho! Aur aisi hi real 3D secrets next video mein dekhni hai toh abhi subscribe kar lo — warna agli video miss ho jayegi!',
    tags: [
      { id: 't_cit', text: 'COMMENT CITY!', bg: '#00B8FF', fg: '#04121C', topPx: 390, startFrac: 0.08, endFrac: 0.48, stem: 'none' },
      { id: 't_sub', text: 'SUBSCRIBE!', bg: '#E11D48', fg: '#FFFFFF', topPx: 390, startFrac: 0.54, endFrac: 0.94, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'whoosh', offsetFrac: 0.02, gain: 0.72 },
      { kind: 'pop', offsetFrac: 0.12, gain: 0.78 },
      { kind: 'ding', offsetFrac: 0.56, gain: 0.88 },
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

// Authentic mechanical lock Foley SFX
async function buildLockFoleySfx(workDir: string): Promise<Record<string, string>> {
  const sr = 44100;
  const map: Record<string, string> = {};

  // 1) Crisp brass pin click
  const makeTick = (freq: number, lenSec: number) => {
    const n = Math.floor(sr * lenSec);
    const arr = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const body = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 95) * 0.72;
      const ping = Math.sin(2 * Math.PI * (freq * 2.15) * t) * Math.exp(-t * 140) * 0.42;
      const grit = (Math.random() - 0.5) * Math.exp(-t * 120) * 0.35;
      arr[i] = Math.tanh((body + ping + grit) * 1.35) * 0.9;
    }
    return arr;
  };
  const pTick = path.join(workDir, 'sfx_pin_tick.wav');
  await writeWav(makeTick(1920, 0.08), sr, pTick);
  map.pin_tick = pTick;

  const pTickHi = path.join(workDir, 'sfx_pin_tick_hi.wav');
  await writeWav(makeTick(2860, 0.09), sr, pTickHi);
  map.pin_tick_hi = pTickHi;

  // 2) Heavy cylinder shear-line lock click
  const hLen = Math.floor(sr * 0.22);
  const hArr = new Float32Array(hLen);
  for (let i = 0; i < hLen; i++) {
    const t = i / sr;
    const clunk = Math.sin(2 * Math.PI * (340 * Math.exp(-t * 18) + 120) * t) * Math.exp(-t * 32) * 0.82;
    const snap = Math.sin(2 * Math.PI * 2240 * t) * Math.exp(-t * 68) * 0.52;
    const noise = (Math.random() - 0.5) * Math.exp(-t * 48) * 0.42;
    hArr[i] = Math.tanh((clunk + snap + noise) * 1.45) * 0.94;
  }
  const pHeavy = path.join(workDir, 'sfx_lock_click_heavy.wav');
  await writeWav(hArr, sr, pHeavy);
  map.lock_click_heavy = pHeavy;

  // 3) Hardened chrome shackle POP open
  const popLen = Math.floor(sr * 0.32);
  const popArr = new Float32Array(popLen);
  for (let i = 0; i < popLen; i++) {
    const t = i / sr;
    const thump = Math.sin(2 * Math.PI * (220 * Math.exp(-t * 14) + 75) * t) * Math.exp(-t * 16) * 0.78;
    const ring = Math.sin(2 * Math.PI * 1380 * t) * Math.exp(-t * 11) * 0.38;
    const ring2 = Math.sin(2 * Math.PI * 3120 * t) * Math.exp(-t * 24) * 0.25;
    popArr[i] = Math.tanh((thump + ring + ring2) * 1.4) * 0.92;
  }
  const pPop = path.join(workDir, 'sfx_shackle_pop.wav');
  await writeWav(popArr, sr, pPop);
  map.shackle_pop = pPop;

  // 4) Subtle metallic pick/key slide brush
  const sLen = Math.floor(sr * 0.28);
  const sArr = new Float32Array(sLen);
  for (let i = 0; i < sLen; i++) {
    const t = i / sr;
    const env = Math.sin((t / 0.28) * Math.PI);
    const scrape = (Math.random() - 0.5) * 0.32 * env;
    const tone = Math.sin(2 * Math.PI * (1600 + t * 1400) * t) * 0.14 * env;
    sArr[i] = Math.tanh((scrape + tone) * 1.2) * 0.65;
  }
  const pSlide = path.join(workDir, 'sfx_pick_slide.wav');
  await writeWav(sArr, sr, pSlide);
  map.pick_slide = pSlide;

  return map;
}

// ============================================================================
// EPIC & ATTRACTIVE CINEMATIC HEIST/MYSTERY BACKGROUND MUSIC (118 BPM!)
// Punchy sub-kick + clockwork ticks + soaring minor synth arp + brass drop!
// ============================================================================

async function buildEpicHeistBed(totalSec: number, outWav: string): Promise<void> {
  const sr = 44100;
  const totalFrames = Math.max(sr, Math.ceil(totalSec * sr));
  const buf = Buffer.allocUnsafe(44 + totalFrames * 4);

  const bpm = 118;
  const beatDur = 60 / bpm; // ~0.508s
  // Cinematic epic progression: Dm -> Bb -> F -> C
  const chords = [
    { bass: 36.71, notes: [146.83, 174.61, 220.0, 293.66] }, // Dm
    { bass: 29.14, notes: [116.54, 146.83, 174.61, 233.08] }, // Bb
    { bass: 43.65, notes: [174.61, 220.0, 261.63, 349.23] }, // F
    { bass: 32.70, notes: [130.81, 164.81, 196.0, 261.63] }, // C
  ];

  // Pseudo-random deterministic noise for crisp hi-hat ticks
  let rng = 1234567;
  const rand = () => {
    rng = (rng * 16807) % 2147483647;
    return (rng / 2147483647) * 2 - 1;
  };

  for (let i = 0; i < totalFrames; i++) {
    const t = i / sr;
    const barIdx = Math.floor(t / (beatDur * 4)) % chords.length;
    const ch = chords[barIdx];

    // 1) Punchy Epic Sub-Bass Kick on every beat (stronger impact on beat 1 of bar!)
    const beatPhase = (t % beatDur) / beatDur;
    const beatInBar = Math.floor(t / beatDur) % 4;
    const kickFreq = 125 * Math.exp(-beatPhase * 15) + 42;
    const kickAmt = beatInBar === 0 ? 0.56 : beatInBar === 2 ? 0.44 : 0.30;
    const kick = Math.sin(2 * Math.PI * kickFreq * (t % beatDur)) * Math.exp(-beatPhase * 8.5) * kickAmt;

    // 2) Clockwork / Heist 16th-note Metallic Hi-Hat Tick
    const sixteenth = beatDur / 4;
    const sPhase = (t % sixteenth) / sixteenth;
    const sIdx = Math.floor(t / sixteenth) % 4;
    const hatAccent = sIdx === 0 ? 0.08 : sIdx === 2 ? 0.14 : 0.05;
    const hat = rand() * Math.exp(-sPhase * 28) * hatAccent;

    // 3) Driving Cinematic 8th-note Synth Arp (gives epic momentum!)
    const eighth = beatDur / 2;
    const ePhase = (t % eighth) / eighth;
    const arpIdx = Math.floor(t / eighth) % 4;
    const arpFreq = ch.notes[arpIdx] * (barIdx % 2 === 1 ? 2 : 1);
    const arpEnv = Math.exp(-ePhase * 6.5) * (0.20 + 0.06 * Math.min(1, t / 6));
    const arpL = (Math.sin(2 * Math.PI * arpFreq * t) * 0.72 + Math.sin(2 * Math.PI * arpFreq * 2 * t) * 0.28) * arpEnv;
    const arpR = (Math.sin(2 * Math.PI * (arpFreq * 1.003) * t) * 0.72 + Math.sin(2 * Math.PI * arpFreq * 2.002 * t) * 0.28) * arpEnv;

    // 4) Warm Epic Brass/String Swell Pad
    const barPos = (t % (beatDur * 4)) / (beatDur * 4);
    const padSwell = 0.55 + 0.45 * Math.sin(barPos * Math.PI);
    const padFreq = ch.notes[1];
    const bassPad = Math.sin(2 * Math.PI * ch.bass * t) * 0.22 + Math.sin(2 * Math.PI * ch.bass * 2 * t) * 0.10;
    const padL = (Math.sin(2 * Math.PI * padFreq * t) * 0.12 + Math.sin(2 * Math.PI * (ch.notes[2] * 0.998) * t) * 0.10) * padSwell;
    const padR = (Math.sin(2 * Math.PI * (padFreq * 1.004) * t) * 0.12 + Math.sin(2 * Math.PI * (ch.notes[2] * 1.002) * t) * 0.10) * padSwell;

    // Energy boost ramp after hook into unlock climax!
    const energy = 0.78 + 0.28 * Math.min(1, t / 18);
    const fadeIn = Math.min(1, t / 0.18);
    const fadeOut = Math.min(1, Math.max(0, (totalSec - t) / 1.1));
    const env = fadeIn * fadeOut * energy * 0.88;

    const l = Math.tanh((kick + hat + arpL + bassPad + padL) * env);
    const r = Math.tanh((kick + hat * 0.88 + arpR + bassPad + padR) * env);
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
  beat: LockBeat;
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
    @font-face { font-family: 'LockAnton'; src: url('${antonFontUri}') format('truetype'); }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${SW}px; height: ${SH}px; overflow: hidden;
      background: #0c1017; color: #FFFFFF;
      font-family: 'LockAnton', Impact, 'Arial Black', sans-serif;
    }
    .bg {
      position: absolute; inset: 0;
      background: radial-gradient(ellipse at 50% 42%, #242d3d 0%, #11161f 58%, #070a0f 100%);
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
    /* MINIMAL moment-triggered key badges ONLY (no cluttered headlines/boxes!) */
    .moment-tag {
      position: absolute; z-index: 50;
      padding: 16px 38px; border-radius: 10px;
      font-family: 'LockAnton', Impact, sans-serif;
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
      if (window.__initLock3D) window.__initLock3D(${JSON.stringify(beat.mode)}, ${renderWidth}, ${renderHeight});
      const __easeBack = (x) => { const t = Math.max(0, Math.min(1, x)); return 1 + 2.65 * Math.pow(t - 1, 3) + 1.65 * Math.pow(t - 1, 2); };
      const __chunks = ${JSON.stringify(chunks)};
      const __tags = ${JSON.stringify(beat.tags)};

      window.__setFrameTime = (t, dur) => {
        const p = Math.min(0.999, Math.max(0, t / Math.max(0.4, dur)));
        if (window.__renderLockFrame) window.__renderLockFrame(t, dur);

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

export async function produceLockShort(params: {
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

  updateJob(6, '3D Engine', 'Bundling Unreal-style PBR 3D padlock cutaway...');
  const built = await esbuild.build({
    entryPoints: [path.resolve(process.cwd(), 'server', 'lock3dClient.ts')],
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

  const sfxWavMap: Record<string, string> = await buildLockFoleySfx(workDir);
  for (const [key, fname] of Object.entries(MAYANK_SHORTS_LOCKED_SPEC.sfxMap)) {
    const srcPath = path.join(assetsRoot, 'sfx', fname);
    const normPath = path.join(workDir, `sfx_${key}.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', srcPath, '-af', 'volume=0.88,afade=t=in:st=0:d=0.01', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', normPath]);
    sfxWavMap[key] = normPath;
  }

  updateJob(16, 'AI Studio Voice', `Synthesizing ${LOCK_BEATS.length} AI Studio Gemini TTS narration beats...`);
  const rawWavs: string[] = [];
  const rawDurs: number[] = [];
  for (let i = 0; i < LOCK_BEATS.length; i++) {
    const { buf, fromCache } = await synthesizeUniformBaritoneWav(LOCK_BEATS[i].spokenText);
    const rawPath = path.join(workDir, `vo_raw_${i}.wav`);
    await fs.writeFile(rawPath, buf);
    rawWavs.push(rawPath);
    rawDurs.push((await probeMedia(rawPath)).durationSec);
    updateJob(16 + Math.round(((i + 1) / LOCK_BEATS.length) * 18), 'AI Studio Voice', `Voice beat ${i + 1}/${LOCK_BEATS.length} ready (${rawDurs[i].toFixed(1)}s)`);
    if (!fromCache && i < LOCK_BEATS.length - 1) await new Promise((r) => setTimeout(r, 250));
  }

  const beatPauseSec = 0.14;
  const endPauseSec = 0.42;
  const gapsTotal = beatPauseSec * (LOCK_BEATS.length - 1) + endPauseSec;
  const rawSum = rawDurs.reduce((a, b) => a + b, 0);
  let tempo = 1.16;
  if (rawSum / tempo + gapsTotal > 48.0) tempo = Math.min(1.26, rawSum / (45.0 - gapsTotal));
  else if (rawSum / tempo + gapsTotal < 34.0) tempo = Math.max(0.98, rawSum / (37.0 - gapsTotal));

  const normWavs: string[] = [];
  const timings: Array<{ startSec: number; exactFrames: number; cutDurSec: number; beat: LockBeat }> = [];
  let frameCursor = 0;
  for (let i = 0; i < LOCK_BEATS.length; i++) {
    const nw = path.join(workDir, `vo_norm_${i}.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawWavs[i], '-af', `atempo=${tempo.toFixed(3)}`, '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', nw]);
    const dur = (await probeMedia(nw)).durationSec;
    normWavs.push(nw);
    const desired = dur + (i === LOCK_BEATS.length - 1 ? endPauseSec : beatPauseSec);
    const exactFrames = Math.max(30, Math.round(desired * FPS));
    timings.push({ startSec: frameCursor / FPS, exactFrames, cutDurSec: exactFrames / FPS, beat: LOCK_BEATS[i] });
    frameCursor += exactFrames;
  }

  const totalDurSec = frameCursor / FPS;
  updateJob(40, 'Epic Audio Master', `Mastering ${totalDurSec.toFixed(1)}s epic 118 BPM cinematic music + lock Foley (-14 LUFS)...`);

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
  await buildEpicHeistBed(totalDurSec, musicWav);

  const mixFilter =
    '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.82[mus];' +
    '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=3[vsc1][vsc2][vmix];' +
    '[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.90[sfx];' +
    '[mus][vsc1]sidechaincompress=threshold=0.030:ratio=2.2:attack=16:release=220[mus_duck];' +
    '[sfx][vsc2]sidechaincompress=threshold=0.028:ratio=2.2:attack=10:release=150[sfx_duck];' +
    '[mus_duck][vmix][sfx_duck]amix=inputs=3:duration=first:dropout_transition=1:normalize=0,alimiter=limit=0.96[outa]';

  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', musicWav, '-i', voiceTrackWav, '-i', sfxTrackWav, '-filter_complex', mixFilter, '-map', '[outa]', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', rawMixedWav]);
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawMixedWav, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=7', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', finalAudioWav]);

  const safeSlug = `lock-short-${job.id}`;
  const finalFilename = `${safeSlug}.mp4`;
  const thumbFilename = `${safeSlug}-thumb.jpg`;
  const finalOutPath = path.join(outputDir, finalFilename);
  const thumbOutPath = path.join(outputDir, thumbFilename);

  // Normalize Gemini-generated high-CTR cover thumbnail to exact 1080x1920 JPEG (ONLY embedded as attached_pic, NOT inside video!)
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
            else reject(new Error(`Lock beat ${i} encode failed (${code}): ${stderr.slice(-300)}`));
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
          const w = window as unknown as { __disposeLock3D?: () => void };
          if (w.__disposeLock3D) w.__disposeLock3D();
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
      throw new Error(`Lock Short FFprobe check failed: ${JSON.stringify(probe)}`);
    }

    await saveProjectCheckpoint({
      jobId: job.id,
      topic: job.title,
      categoryName: job.categoryName,
      format: '9:16',
      targetDurationLabel: `${probe.durationSec.toFixed(0)} seconds`,
      routeEndpoint: '/api/render-lock-short',
      status: 'completed',
      progress: 100,
      stage: 'Verified & Ready',
      completedSteps: ['3d_bundle_ready', 'gemini_thumbnail_attached', 'ai_studio_voice_ready', 'epic_audio_mastered', 'final_mp4_verified'],
      nextStep: 'Completed',
      beatCount: LOCK_BEATS.length,
      completedBeats: LOCK_BEATS.map((_, i) => i),
      workDir,
      seoPack: LOCK_SEO_PACK,
      videoUrl: `/outputs/${finalFilename}`,
      thumbnailUrl: `/outputs/${thumbFilename}`,
      downloadName: finalFilename,
      durationSec: probe.durationSec,
      updatedAt: new Date().toISOString(),
    });

    updateJob(100, 'Verified & Ready', `Rendered ${probe.durationSec.toFixed(1)}s 1080x1920 Lockpicking Cutaway Short.`);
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
