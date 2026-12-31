import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { chromium, type Browser } from 'playwright';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import { assembleStereoPcmTrack, synthesizeUniformBaritoneWav } from './fakeGuruRenderer.ts';
import { probeMedia, runCmd } from './media.ts';
import { MAYANK_SHORTS_LOCKED_SPEC, MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { SpaceSceneMode } from './space3dClient.ts';
import type { ProbeResult, ProductionJob } from './types.ts';

const SW = 1080;
const SH = 1920;
const FPS = 20;

const GEMINI_THUMB_SOURCE = path.resolve(
  process.cwd(),
  'src',
  'assets',
  'images',
  'space_nosuit_thumb_v1_1797682393799.jpg'
);

export const SPACE_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'Space Suit Ke Bina 5 Second Space Mein Chale Jao To Kya Hoga? 🚀😱 #Shorts',
    '5 Sec In Space! Insaan Barf Kyun NAHI Jamta? (Real Science) 🤯🌌 #Shorts',
    'Hollywood Myth BUSTED! Space Mein Aapke Lungs Ke Saath YEH Hota Hai 😨🪐 #Shorts',
    'Bina Suit Ke Space: 5 Second Mein Kya Hoga? 3D X-Ray 🚀🔥 #Shorts',
  ],
  description:
    'Kya hoga agar aap space suit ke bina sirf 5 second ke liye space mein chale jao? Filmon ki tarah barf jam jayegi ya kuch aur?\n\n1️⃣ Pehle 1 Second: Space mein hawa ka pressure ZERO hai — saans rokoge to lungs phat sakte hain!\n2️⃣ 2–5 Second: Skin stretch ho kar body ko bachati hai, lekin munh aur aankhon ka paani ubalne lagta hai (Ebullism)!\n3️⃣ 15 Second Warning: Oxygen khoon se bahar nikalne lagti hai — is liye astronaut ko foran airlock mein wapas kheenchna zaroori hai!\n\nDosto, agar aapko space mein sirf paanch second milen to aap sabse pehle kya karoge? Comment mein zaroor batana! 👇\n\n#SpaceScience #3DCutaway #Astronaut #NASA #MythBusted #Shorts',
  tags: 'space suit ke bina space mein kya hoga, 5 seconds in space without suit, ebullism boiling saliva space, nasa space myth busted urdu, astronaut 3d cutaway shorts, science facts urdu',
  hashtags: ['#SpaceScience', '#3DCutaway', '#Astronaut', '#MythBusted', '#Shorts'],
  pinnedComment: 'Dosto, agar aapko space mein sirf 5 second milen to aap sabse pehle kya karoge? Comment mein zaroor batana! 👇',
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

interface SpaceBeat {
  id: string;
  mode: SpaceSceneMode;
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

// ZERO channel name anywhere! Exact "Kya hoga agar..." hook + Locked situation question + subscribe kiss CTA!
const SPACE_BEATS: SpaceBeat[] = [
  {
    id: 'spc_01_hook',
    mode: 'hook_float',
    spokenText:
      'Kya hoga agar aap space suit ke bina sirf paanch second ke liye space mein chale jao? Filmon ki tarah barf jam jayegi ya kuch aur?',
    tags: [
      { id: 't_5s', text: '5 SECONDS?', bg: '#E11D48', fg: '#FFFFFF', topPx: 365, startFrac: 0.28, endFrac: 0.88, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'airlock_hiss', offsetFrac: 0.04, gain: 0.88 },
      { kind: 'helmet_pop', offsetFrac: 0.24, gain: 0.90 },
      { kind: 'vacuum_whoosh', offsetFrac: 0.45, gain: 0.78 },
    ],
  },
  {
    id: 'spc_02_lungs',
    mode: 'lung_expand',
    spokenText:
      'Pehle ek second mein hi space ka zero pressure aapke phephdon ko phulaane lagta hai! Agar aapne saans roki to lungs phat sakte hain, is liye turant saans bahar chhodni padegi.',
    tags: [
      { id: 't_zp', text: 'ZERO PRESSURE', bg: '#E11D48', fg: '#FFFFFF', topPx: 355, startFrac: 0.14, endFrac: 0.50, stem: 'down' },
      { id: 't_ex', text: 'EXHALE NOW!', bg: '#00B8FF', fg: '#04121C', topPx: 355, startFrac: 0.54, endFrac: 0.92, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'vacuum_whoosh', offsetFrac: 0.08, gain: 0.76 },
      { kind: 'heartbeat_thump', offsetFrac: 0.24, gain: 0.88 },
      { kind: 'heartbeat_thump', offsetFrac: 0.46, gain: 0.82 },
      { kind: 'airlock_hiss', offsetFrac: 0.58, gain: 0.90 },
    ],
  },
  {
    id: 'spc_03_boil',
    mode: 'ebullism_boil',
    spokenText:
      'Hairat ki baat hai — aap barf nahi jamte, aur na hi aapki body phat-ti hai! Balki kam pressure ki wajah se munh aur aankhon ka paani thanda reh kar bhi ubalne lagta hai.',
    tags: [
      { id: 't_noice', text: 'NO FREEZING!', bg: '#3BE07A', fg: '#041C0F', topPx: 355, startFrac: 0.12, endFrac: 0.48, stem: 'none' },
      { id: 't_eb', text: 'EBULLISM!', bg: '#00B8FF', fg: '#04121C', topPx: 355, startFrac: 0.54, endFrac: 0.92, stem: 'down' },
    ],
    sfxCues: [
      { kind: 'pop', offsetFrac: 0.18, gain: 0.70 },
      { kind: 'bubble_boil', offsetFrac: 0.44, gain: 0.95 },
      { kind: 'bubble_boil', offsetFrac: 0.70, gain: 0.85 },
    ],
  },
  {
    id: 'spc_04_rescue',
    mode: 'o2_rescue',
    spokenText:
      'Paanch second mein aap zinda bach sakte hain — lekin agar pandrah second tak wapas airlock mein na kheencha jaye, to khoon ki oxygen khatam hone se behoshi aa jayegi!',
    tags: [
      { id: 't_15s', text: '15 SEC LIMIT', bg: '#FACC15', fg: '#090B0E', topPx: 355, startFrac: 0.24, endFrac: 0.62, stem: 'none' },
      { id: 't_air', text: 'AIRLOCK SAVE', bg: '#3BE07A', fg: '#041C0F', topPx: 355, startFrac: 0.64, endFrac: 0.94, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'heartbeat_thump', offsetFrac: 0.16, gain: 0.88 },
      { kind: 'riser', offsetFrac: 0.34, gain: 0.72 },
      { kind: 'airlock_hiss', offsetFrac: 0.62, gain: 0.95 },
      { kind: 'thud', offsetFrac: 0.74, gain: 0.82 },
    ],
  },
  {
    id: 'spc_05_cta',
    mode: 'verdict_cta',
    spokenText:
      'Dosto, agar aapko space mein sirf paanch second milen to aap sabse pehle kya karoge? Comment mein zaroor batana, aur subscribe wale button ko ek chummi karte hue jana!',
    tags: [
      { id: 't_q', text: '5 SEC IN SPACE?', bg: '#F97316', fg: '#FFFFFF', topPx: 355, startFrac: 0.08, endFrac: 0.50, stem: 'none' },
    ],
    showSubButton: true,
    sfxCues: [
      { kind: 'whoosh', offsetFrac: 0.02, gain: 0.68 },
      { kind: 'pop', offsetFrac: 0.12, gain: 0.74 },
      { kind: 'button_click', offsetFrac: 0.72, gain: 0.96 },
      { kind: 'ding', offsetFrac: 0.74, gain: 0.92 },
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

// Authentic Space + Science Foley SFX
async function buildSpaceFoleySfx(workDir: string): Promise<Record<string, string>> {
  const sr = 44100;
  const map: Record<string, string> = {};

  // 1) Airlock pressurized hiss
  const hLen = Math.floor(sr * 0.85);
  const hArr = new Float32Array(hLen);
  for (let i = 0; i < hLen; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.06) * Math.exp(-t * 3.0);
    hArr[i] = Math.tanh((Math.random() - 0.5) * env * 1.1) * 0.85;
  }
  const pHiss = path.join(workDir, 'sfx_airlock_hiss.wav');
  await writeWav(hArr, sr, pHiss);
  map.airlock_hiss = pHiss;

  // 2) Helmet latch pop
  const hpLen = Math.floor(sr * 0.22);
  const hpArr = new Float32Array(hpLen);
  for (let i = 0; i < hpLen; i++) {
    const t = i / sr;
    const pop = Math.sin(2 * Math.PI * (340 * Math.exp(-t * 22) + 85) * t) * Math.exp(-t * 26) * 0.9;
    const clack = Math.sin(2 * Math.PI * 1950 * t) * Math.exp(-t * 95) * 0.45;
    hpArr[i] = Math.tanh((pop + clack) * 1.4) * 0.9;
  }
  const pPop = path.join(workDir, 'sfx_helmet_pop.wav');
  await writeWav(hpArr, sr, pPop);
  map.helmet_pop = pPop;

  // 3) Deep vacuum sub-whoosh
  const vwLen = Math.floor(sr * 0.72);
  const vwArr = new Float32Array(vwLen);
  for (let i = 0; i < vwLen; i++) {
    const t = i / sr;
    const env = Math.sin((t / 0.72) * Math.PI);
    const sub = Math.sin(2 * Math.PI * (96 - t * 60) * t) * env * 0.78;
    const air = (Math.random() - 0.5) * env * 0.22;
    vwArr[i] = Math.tanh((sub + air) * 1.3) * 0.85;
  }
  const pVw = path.join(workDir, 'sfx_vacuum_whoosh.wav');
  await writeWav(vwArr, sr, pVw);
  map.vacuum_whoosh = pVw;

  // 4) Ebullism liquid boiling bubbles
  const bbLen = Math.floor(sr * 0.95);
  const bbArr = new Float32Array(bbLen);
  for (let i = 0; i < bbLen; i++) {
    const t = i / sr;
    let s = 0;
    for (let k = 0; k < 6; k++) {
      const start = k * 0.14;
      if (t >= start && t < start + 0.12) {
        const dt = t - start;
        const f = 380 + k * 75 + dt * 2400;
        s += Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 28) * 0.5;
      }
    }
    bbArr[i] = Math.tanh(s * 1.4) * 0.88;
  }
  const pBb = path.join(workDir, 'sfx_bubble_boil.wav');
  await writeWav(bbArr, sr, pBb);
  map.bubble_boil = pBb;

  // 5) Dramatic muffled heartbeat thump
  const hbLen = Math.floor(sr * 0.44);
  const hbArr = new Float32Array(hbLen);
  for (let i = 0; i < hbLen; i++) {
    const t = i / sr;
    const lub = Math.sin(2 * Math.PI * 58 * t) * Math.exp(-t * 14) * 0.95;
    const dub = t > 0.18 ? Math.sin(2 * Math.PI * 52 * (t - 0.18)) * Math.exp(-(t - 0.18) * 18) * 0.72 : 0;
    hbArr[i] = Math.tanh((lub + dub) * 1.45) * 0.94;
  }
  const pHb = path.join(workDir, 'sfx_heartbeat_thump.wav');
  await writeWav(hbArr, sr, pHb);
  map.heartbeat_thump = pHb;

  // 6) Crisp UI Subscribe button click
  const bcLen = Math.floor(sr * 0.08);
  const bcArr = new Float32Array(bcLen);
  for (let i = 0; i < bcLen; i++) {
    const t = i / sr;
    bcArr[i] = Math.tanh((Math.sin(2 * Math.PI * 1480 * t) * 0.8 + (Math.random() - 0.5) * 0.4) * Math.exp(-t * 110) * 1.5) * 0.92;
  }
  const pBc = path.join(workDir, 'sfx_button_click.wav');
  await writeWav(bcArr, sr, pBc);
  map.button_click = pBc;

  return map;
}

// ============================================================================
// COSMIC SCIENCE / FACTS 114 BPM BACKGROUND MUSIC (Zack D / Kurzgesagt vibe!)
// ============================================================================

async function buildCosmicScienceBed(totalSec: number, outWav: string): Promise<void> {
  const sr = 44100;
  const totalFrames = Math.max(sr, Math.ceil(totalSec * sr));
  const buf = Buffer.allocUnsafe(44 + totalFrames * 4);

  const bpm = 114;
  const beatDur = 60 / bpm;
  // Intriguing Cosmic Science progression: Am -> F -> C -> G
  const chords = [
    { bass: 55.0, pluck: [220.0, 261.63, 329.63, 440.0, 329.63, 261.63, 246.94, 220.0], pad: [110.0, 164.81, 220.0] },
    { bass: 43.65, pluck: [174.61, 220.0, 261.63, 349.23, 261.63, 220.0, 196.0, 174.61], pad: [87.31, 130.81, 174.61] },
    { bass: 65.41, pluck: [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 261.63], pad: [130.81, 196.0, 261.63] },
    { bass: 49.0, pluck: [196.0, 246.94, 293.66, 392.0, 293.66, 246.94, 220.0, 196.0], pad: [98.0, 146.83, 196.0] },
  ];

  let rng = 13572468;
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
    const kickFreq = 108 * Math.exp(-beatPhase * 15) + 42;
    const kickAmt = beatInBar === 0 ? 0.50 : beatInBar === 2 ? 0.36 : 0.16;
    const kick = Math.sin(2 * Math.PI * kickFreq * (t % beatDur)) * Math.exp(-beatPhase * 9.5) * kickAmt;

    const eighth = beatDur / 2;
    const sixteenth = beatDur / 4;
    const sPhase = (t % sixteenth) / sixteenth;
    const sIdx = Math.floor(t / sixteenth) % 8;
    const tickAmp = sIdx % 4 === 2 ? 0.13 : sIdx % 2 === 0 ? 0.08 : 0.04;
    const shaker = rand() * Math.exp(-sPhase * 28) * tickAmp;

    // Glassy cosmic marimba / celesta pluck motif
    const ePhase = (t % eighth) / eighth;
    const eIdx = Math.floor(t / eighth) % 8;
    const pFreq = ch.pluck[eIdx] * 2;
    const pEnv = Math.exp(-ePhase * 8.0) * (1 - Math.exp(-ePhase * 90));
    const overtone = Math.sin(2 * Math.PI * pFreq * 2.0 * t) * 0.22 * Math.exp(-ePhase * 16);
    const pluckL = (Math.sin(2 * Math.PI * pFreq * t) * 0.72 + overtone) * pEnv * 0.25;
    const pluckR = (Math.sin(2 * Math.PI * (pFreq * 1.004) * t) * 0.72 + overtone) * pEnv * 0.25;

    const bassEnv = 0.65 + 0.35 * Math.sin(2 * Math.PI * (t / beatDur));
    const subBass = (Math.sin(2 * Math.PI * ch.bass * t) * 0.26 + Math.sin(2 * Math.PI * ch.bass * 2 * t) * 0.12) * bassEnv;

    // Shimmering wide-stereo deep space synth pad
    const barPos = (t % barDur) / barDur;
    const swell = 0.55 + 0.45 * Math.sin(barPos * Math.PI);
    const padL = (
      Math.sin(2 * Math.PI * ch.pad[0] * t) * 0.12 +
      Math.sin(2 * Math.PI * (ch.pad[1] * 0.998) * t) * 0.10 +
      Math.sin(2 * Math.PI * ch.pad[2] * t) * 0.06
    ) * swell;
    const padR = (
      Math.sin(2 * Math.PI * (ch.pad[0] * 1.003) * t) * 0.12 +
      Math.sin(2 * Math.PI * (ch.pad[1] * 1.002) * t) * 0.10 +
      Math.sin(2 * Math.PI * (ch.pad[2] * 0.997) * t) * 0.06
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
  beat: SpaceBeat;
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

  // High-converting animated RED SUBSCRIBE BUTTON + clicking cursor + bell ring in Beat 5!
  const subWidgetHtml = beat.showSubButton
    ? `<div id="subWidget" class="sub-widget">
        <div id="subBtn" class="sub-btn">
          <span id="subBtnText">SUBSCRIBE</span>
          <span id="bellIcon" class="bell-icon">🔔</span>
        </div>
        <div id="kissBurst" class="kiss-burst">❤️</div>
        <div id="cursorSvg" class="cursor-hand">
          <svg width="86" height="86" viewBox="0 0 24 24" fill="#FFFFFF" stroke="#090B0E" stroke-width="1.4">
            <path d="M5 3l14 9-6.5 1.5L10 20 5 3z"/>
          </svg>
        </div>
      </div>`
    : '';

  return `<!doctype html><html><head><style>
    @font-face { font-family: 'SpaceAnton'; src: url('${antonFontUri}') format('truetype'); }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${SW}px; height: ${SH}px; overflow: hidden;
      background: #030712; color: #FFFFFF;
      font-family: 'SpaceAnton', Impact, 'Arial Black', sans-serif;
    }
    .bg {
      position: absolute; inset: 0;
      background: radial-gradient(ellipse at 50% 48%, #0c1f3d 0%, #050a18 58%, #02040a 100%);
    }
    #threeCanvas { position: absolute; left: 0; top: 0; width: ${SW}px; height: ${SH}px; z-index: 15; }
    .vig {
      position: absolute; inset: 0; z-index: 30; pointer-events: none;
      background: linear-gradient(180deg, rgba(2,6,18,0.45) 0%, rgba(2,6,18,0) 16%, rgba(2,6,18,0) 76%, rgba(2,6,18,0.72) 100%);
    }
    .grain {
      position: absolute; inset: 0; z-index: 35; pointer-events: none;
      background: url('${grainUri}') repeat; background-size: 540px 540px; opacity: 0.04;
    }
    .moment-tag {
      position: absolute; z-index: 50;
      padding: 16px 38px; border-radius: 10px;
      font-family: 'SpaceAnton', Impact, sans-serif;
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
    .sub-widget {
      position: absolute; left: 50%; top: 345px; transform: translateX(-50%);
      z-index: 60; opacity: 0; pointer-events: none;
    }
    .sub-btn {
      display: flex; align-items: center; gap: 18px;
      padding: 26px 58px; border-radius: 60px;
      background: #E11D48; color: #FFFFFF;
      font-family: 'Inter', 'Arial Black', sans-serif; font-weight: 900;
      font-size: 56px; letter-spacing: 2px;
      box-shadow: 0 22px 54px rgba(225,29,72,0.58), 0 0 0 6px rgba(255,255,255,0.22);
      white-space: nowrap;
    }
    .bell-icon { display: inline-block; font-size: 52px; transform-origin: top center; }
    .cursor-hand { position: absolute; left: 260px; top: 90px; filter: drop-shadow(0 6px 12px rgba(0,0,0,0.75)); }
    .kiss-burst {
      position: absolute; left: 50%; top: -20px; transform: translateX(-50%) scale(0);
      font-size: 74px; opacity: 0;
    }
    .caption-dock {
      position: absolute; left: 56px; right: 56px; bottom: 215px; z-index: 70;
      text-align: center; pointer-events: none;
    }
    .caption-line {
      display: inline-block; max-width: 960px;
      font-family: 'Inter', 'Arial Black', sans-serif; font-weight: 900;
      font-size: 50px; line-height: 1.24; color: #FFFFFF;
      -webkit-text-stroke: 8px rgba(4, 8, 18, 0.94);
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
    ${subWidgetHtml}
    <div class="caption-dock"><div class="caption-line" id="captionLine"></div></div>
    <script>${threeBundleCode}</script>
    <script>
      if (window.__initSpace3D) window.__initSpace3D(${JSON.stringify(beat.mode)}, ${renderWidth}, ${renderHeight});
      const __easeBack = (x) => { const t = Math.max(0, Math.min(1, x)); return 1 + 2.65 * Math.pow(t - 1, 3) + 1.65 * Math.pow(t - 1, 2); };
      const __chunks = ${JSON.stringify(chunks)};
      const __tags = ${JSON.stringify(beat.tags)};
      const __showSub = ${JSON.stringify(Boolean(beat.showSubButton))};

      window.__setFrameTime = (t, dur) => {
        const p = Math.min(0.999, Math.max(0, t / Math.max(0.4, dur)));
        if (window.__renderSpaceFrame) window.__renderSpaceFrame(t, dur);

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
            if (p < 0.54) {
              sw.style.opacity = '0';
            } else {
              const enter = Math.min(1, (p - 0.54) / 0.07);
              sw.style.opacity = String(enter);
              const clicked = p >= 0.72;
              const pressScale = (p >= 0.70 && p < 0.76) ? 0.88 : (0.76 + 0.24 * __easeBack(enter));
              sw.style.transform = 'translateX(-50%) scale(' + pressScale.toFixed(3) + ')';

              // Animate cursor flying smoothly onto the button and clicking!
              const cp = Math.min(1, Math.max(0, (p - 0.56) / 0.14));
              cur.style.left = (380 - cp * 155).toFixed(1) + 'px';
              cur.style.top = (180 - cp * 125).toFixed(1) + 'px';

              if (clicked) {
                btn.style.background = '#334155';
                btn.style.boxShadow = '0 14px 36px rgba(0,0,0,0.65), 0 0 0 5px rgba(56,189,248,0.65)';
                txt.textContent = 'SUBSCRIBED';
                const ring = Math.sin((p - 0.72) * 58) * Math.max(0, 1 - (p - 0.72) * 3.5) * 28;
                bell.style.transform = 'rotate(' + ring.toFixed(1) + 'deg)';
                const kp = Math.min(1, (p - 0.72) / 0.22);
                kiss.style.opacity = String(Math.sin(kp * Math.PI));
                kiss.style.top = (-20 - kp * 115).toFixed(1) + 'px';
                kiss.style.transform = 'translateX(-50%) scale(' + (0.6 + kp * 0.9).toFixed(2) + ')';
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

export async function produceSpaceShort(params: {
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

  updateJob(6, '3D Engine', 'Bundling Professor-Of-How style orbital Earth + ISS + astronaut 3D cutaway...');
  const built = await esbuild.build({
    entryPoints: [path.resolve(process.cwd(), 'server', 'space3dClient.ts')],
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

  const sfxWavMap: Record<string, string> = await buildSpaceFoleySfx(workDir);
  for (const [key, fname] of Object.entries(MAYANK_SHORTS_LOCKED_SPEC.sfxMap)) {
    const srcPath = path.join(assetsRoot, 'sfx', fname);
    const normPath = path.join(workDir, `sfx_${key}.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', srcPath, '-af', 'volume=0.88,afade=t=in:st=0:d=0.01', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', normPath]);
    sfxWavMap[key] = normPath;
  }

  updateJob(16, 'AI Studio Voice', `Synthesizing ${SPACE_BEATS.length} uniform Gemini Charon narration beats...`);
  const rawWavs: string[] = [];
  const rawDurs: number[] = [];
  for (let i = 0; i < SPACE_BEATS.length; i++) {
    const { buf, fromCache } = await synthesizeUniformBaritoneWav(SPACE_BEATS[i].spokenText);
    const rawPath = path.join(workDir, `vo_raw_${i}.wav`);
    await fs.writeFile(rawPath, buf);
    rawWavs.push(rawPath);
    rawDurs.push((await probeMedia(rawPath)).durationSec);
    updateJob(16 + Math.round(((i + 1) / SPACE_BEATS.length) * 18), 'AI Studio Voice', `Voice beat ${i + 1}/${SPACE_BEATS.length} ready (${rawDurs[i].toFixed(1)}s)`);
    if (!fromCache && i < SPACE_BEATS.length - 1) await new Promise((r) => setTimeout(r, 250));
  }

  const beatPauseSec = 0.14;
  const endPauseSec = 0.45;
  const gapsTotal = beatPauseSec * (SPACE_BEATS.length - 1) + endPauseSec;
  const rawSum = rawDurs.reduce((a, b) => a + b, 0);
  let tempo = 1.15;
  if (rawSum / tempo + gapsTotal > 48.0) tempo = Math.min(1.26, rawSum / (45.0 - gapsTotal));
  else if (rawSum / tempo + gapsTotal < 36.0) tempo = Math.max(0.98, rawSum / (39.0 - gapsTotal));

  const normWavs: string[] = [];
  const timings: Array<{ startSec: number; exactFrames: number; cutDurSec: number; beat: SpaceBeat }> = [];
  let frameCursor = 0;
  for (let i = 0; i < SPACE_BEATS.length; i++) {
    const nw = path.join(workDir, `vo_norm_${i}.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawWavs[i], '-af', `atempo=${tempo.toFixed(3)}`, '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', nw]);
    const dur = (await probeMedia(nw)).durationSec;
    normWavs.push(nw);
    const desired = dur + (i === SPACE_BEATS.length - 1 ? endPauseSec : beatPauseSec);
    const exactFrames = Math.max(30, Math.round(desired * FPS));
    timings.push({ startSec: frameCursor / FPS, exactFrames, cutDurSec: exactFrames / FPS, beat: SPACE_BEATS[i] });
    frameCursor += exactFrames;
  }

  const totalDurSec = frameCursor / FPS;
  updateJob(40, 'Cosmic Audio Master', `Mastering ${totalDurSec.toFixed(1)}s 114 BPM science/cosmic score + Space Foley (-14 LUFS)...`);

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
  const musicWav = path.join(workDir, 'music_cosmic.wav');
  const rawMixedWav = path.join(workDir, 'raw_mixed.wav');
  const finalAudioWav = path.join(workDir, 'final_lufs14.wav');

  await assembleStereoPcmTrack(voiceInputs, totalDurSec, voiceTrackWav);
  await assembleStereoPcmTrack(sfxInputs, totalDurSec, sfxTrackWav);
  await buildCosmicScienceBed(totalDurSec, musicWav);

  const mixFilter =
    '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.92[mus];' +
    '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=3[vsc1][vsc2][vmix];' +
    '[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.96[sfx];' +
    '[mus][vsc1]sidechaincompress=threshold=0.036:ratio=2.0:attack=16:release=220[mus_duck];' +
    '[sfx][vsc2]sidechaincompress=threshold=0.030:ratio=2.0:attack=10:release=150[sfx_duck];' +
    '[mus_duck][vmix][sfx_duck]amix=inputs=3:duration=first:dropout_transition=1:normalize=0,alimiter=limit=0.96[outa]';

  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', musicWav, '-i', voiceTrackWav, '-i', sfxTrackWav, '-filter_complex', mixFilter, '-map', '[outa]', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', rawMixedWav]);
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawMixedWav, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=7', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', finalAudioWav]);

  const safeSlug = `space-short-${job.id}`;
  const finalFilename = `${safeSlug}.mp4`;
  const thumbFilename = `${safeSlug}-thumb.jpg`;
  const finalOutPath = path.join(outputDir, finalFilename);
  const thumbOutPath = path.join(outputDir, thumbFilename);

  // Normalize Gemini high-CTR cover thumbnail to exact 1080x1920 JPEG (ONLY embedded as attached_pic!)
  updateJob(48, 'Gemini Cover Art', 'Preparing 1080x1920 Gemini high-CTR Space cover thumbnail...');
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
            else reject(new Error(`Space beat ${i} encode failed (${code}): ${stderr.slice(-300)}`));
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
          const w = window as unknown as { __disposeSpace3D?: () => void };
          if (w.__disposeSpace3D) w.__disposeSpace3D();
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
      throw new Error(`Space Short FFprobe check failed: ${JSON.stringify(probe)}`);
    }

    await saveProjectCheckpoint({
      jobId: job.id,
      topic: job.title,
      categoryName: job.categoryName,
      format: '9:16',
      targetDurationLabel: `${probe.durationSec.toFixed(0)} seconds`,
      routeEndpoint: '/api/render-space-short',
      status: 'completed',
      progress: 100,
      stage: 'Verified & Ready',
      completedSteps: ['3d_bundle_ready', 'gemini_thumbnail_attached', 'ai_studio_voice_ready', 'cosmic_audio_mastered', 'final_mp4_verified'],
      nextStep: 'Completed',
      beatCount: SPACE_BEATS.length,
      completedBeats: SPACE_BEATS.map((_, i) => i),
      workDir,
      seoPack: SPACE_SEO_PACK,
      videoUrl: `/outputs/${finalFilename}`,
      thumbnailUrl: `/outputs/${thumbFilename}`,
      downloadName: finalFilename,
      durationSec: probe.durationSec,
      updatedAt: new Date().toISOString(),
    });

    updateJob(100, 'Verified & Ready', `Rendered ${probe.durationSec.toFixed(1)}s 1080x1920 Space Without Suit Short.`);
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
