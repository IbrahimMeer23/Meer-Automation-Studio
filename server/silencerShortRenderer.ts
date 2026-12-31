import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { chromium, type Browser } from 'playwright';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import { assembleStereoPcmTrack, synthesizeUniformBaritoneWav } from './fakeGuruRenderer.ts';
import { probeMedia, runCmd } from './media.ts';
import { MAYANK_SHORTS_LOCKED_SPEC, MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { SilencerSceneMode } from './silencer3dClient.ts';
import type { ProbeResult, ProductionJob } from './types.ts';

const SW = 1080;
const SH = 1920;
const FPS = 20;

export const SILENCER_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'Silencer Lagane Ke Baad Bhi Gun Itni Tez Kyun Bajti Hai? 🤯 #Shorts',
    'Movies Lie About Silencers! Real 3D Cutaway Explained #Shorts',
    '160 dB vs 132 dB — Asli Silencer Ka Secret! #Shorts #Science',
  ],
  description:
    'Filmon mein silencer lagte hi gun bas halki si "pew" karti hai… lekin asli zindagi mein phir bhi 132 dB ka dhamaka kyun hota hai? Is 3D cutaway Short mein dekhiye:\n\n1️⃣ K-Baffle Chambers: High-pressure garam gas ko andar rok kar cool down karte hain.\n2️⃣ Supersonic Sonic Crack: Jab goli 343 m/s (awaaz ki speed) se tez nikal kar Mach cone banati hai!\n3️⃣ Subsonic Ammo + Slide Clack: Awaaz kam zaroor hoti hai, magar 100% gayab kabhi nahi!\n\n#Silencer #Suppressor #3DPhysics #Ballistics #Shorts #ScienceFacts #Engineering',
  tags: 'silencer kaise kaam karta hai, real silencer sound vs movies, suppressor 3d cutaway animation, supersonic sonic crack, subsonic ammo, gun silencer science urdu, physics shorts',
  hashtags: ['#Silencer', '#Suppressor', '#3DPhysics', '#Shorts', '#ScienceFacts'],
  pinnedComment: 'Aapko pehle pata tha ke silencer ke andar chhote steel chambers hote hain? Comment mein batayein! 👇',
};

interface MomentTag {
  id: string;
  text: string;
  bg: string;
  fg: string;
  leftPx: number;
  topPx: number;
  startFrac: number;
  endFrac: number;
  stem?: 'down' | 'up' | 'none';
}

interface SilencerBeat {
  id: string;
  mode: SilencerSceneMode;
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

// ZERO channel name inside spokenText or on-screen tags; MINIMAL key-point tags only!
const SILENCER_BEATS: SilencerBeat[] = [
  {
    id: 'sil_01_hook',
    mode: 'hook',
    spokenText:
      'Filmon mein silencer lagte hi gun bas halki si pew karti hai... lekin asli zindagi mein phir bhi kaan phaad dene wala dhamaka kyun hota hai?',
    tags: [
      { id: 'h1', text: '160 dB', bg: '#E11D48', fg: '#FFFFFF', leftPx: 380, topPx: 540, startFrac: 0.14, endFrac: 0.42, stem: 'none' },
      { id: 'h2', text: 'STILL 132 dB', bg: '#FACC15', fg: '#090B0E', leftPx: 310, topPx: 540, startFrac: 0.68, endFrac: 0.96, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'whoosh', offsetFrac: 0.02, gain: 0.72 },
      { kind: 'gun_raw', offsetFrac: 0.10, gain: 1.0 },
      { kind: 'click', offsetFrac: 0.50, gain: 0.9 },
      { kind: 'gun_suppressed', offsetFrac: 0.67, gain: 0.96 },
      { kind: 'sonic_snap', offsetFrac: 0.74, gain: 0.85 },
    ],
  },
  {
    id: 'sil_02_xray',
    mode: 'baffle_xray',
    spokenText:
      'Silencer ke andar koi rui ya foam nahi hota — balke steel ke curved cone chambers hote hain jinhein baffles kehte hain.',
    tags: [
      { id: 'x1', text: 'K-BAFFLES', bg: '#00B8FF', fg: '#04121C', leftPx: 360, topPx: 590, startFrac: 0.48, endFrac: 0.90, stem: 'down' },
    ],
    sfxCues: [
      { kind: 'whoosh', offsetFrac: 0.04, gain: 0.72 },
      { kind: 'click', offsetFrac: 0.22, gain: 0.85 },
      { kind: 'pop', offsetFrac: 0.49, gain: 0.85 },
    ],
  },
  {
    id: 'sil_03_gas_trap',
    mode: 'gas_trap',
    spokenText:
      'Goli nikalte hi tez garam gas in chambers mein phans kar ghoomti aur thandi hoti hai — bilkul car ke exhaust muffler ki tarah!',
    tags: [
      { id: 'g1', text: 'GAS TRAPPED', bg: '#F97316', fg: '#FFFFFF', leftPx: 345, topPx: 590, startFrac: 0.30, endFrac: 0.76, stem: 'down' },
    ],
    sfxCues: [
      { kind: 'gun_suppressed', offsetFrac: 0.08, gain: 0.95 },
      { kind: 'riser', offsetFrac: 0.28, gain: 0.65 },
      { kind: 'pop', offsetFrac: 0.32, gain: 0.78 },
    ],
  },
  {
    id: 'sil_04_sonic_crack',
    mode: 'sonic_crack',
    spokenText:
      'Gas ki awaaz toh dab jati hai, lekin agar goli awaaz ki speed se tez nikle, toh hawa cheer kar ek naya sonic boom bana deti hai!',
    tags: [
      { id: 's1', text: '380 M/S', bg: '#00B8FF', fg: '#04121C', leftPx: 390, topPx: 540, startFrac: 0.26, endFrac: 0.56, stem: 'none' },
      { id: 's2', text: 'SONIC BOOM', bg: '#E11D48', fg: '#FFFFFF', leftPx: 315, topPx: 540, startFrac: 0.59, endFrac: 0.92, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'whoosh', offsetFrac: 0.03, gain: 0.78 },
      { kind: 'sonic_snap', offsetFrac: 0.34, gain: 1.0 },
      { kind: 'thud', offsetFrac: 0.60, gain: 0.85 },
    ],
  },
  {
    id: 'sil_05_subsonic',
    mode: 'subsonic_compare',
    spokenText:
      'Subsonic goli lagane se sonic boom khatam ho jata hai, phir bhi gun ka steel slide takrane ki awaaz aati hai. Toh kya filmon wala silencer sach hai ya sirf myth? Comment mein batayein!',
    tags: [
      { id: 'b1', text: '300 M/S', bg: '#3BE07A', fg: '#041C0F', leftPx: 385, topPx: 540, startFrac: 0.14, endFrac: 0.48, stem: 'none' },
      { id: 'b2', text: 'SLIDE CLACK', bg: '#FACC15', fg: '#090B0E', leftPx: 310, topPx: 540, startFrac: 0.50, endFrac: 0.76, stem: 'none' },
    ],
    sfxCues: [
      { kind: 'gun_suppressed', offsetFrac: 0.08, gain: 0.75 },
      { kind: 'click', offsetFrac: 0.50, gain: 0.95 },
      { kind: 'ding', offsetFrac: 0.82, gain: 0.82 },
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

// Synthesize authentic ballistics Foley SFX (raw gunshot, suppressed thump, supersonic crack)
async function buildBallisticsSfx(workDir: string): Promise<Record<string, string>> {
  const sr = 44100;
  const map: Record<string, string> = {};

  // 1) Raw Unsuppressed Gunshot (160 dB style punchy transient + boom)
  const rawLen = Math.floor(sr * 0.65);
  const raw = new Float32Array(rawLen);
  for (let i = 0; i < rawLen; i++) {
    const t = i / sr;
    const noise = Math.sin(i * 12.9898 + Math.sin(i * 0.37) * 43758) * 0.5 + (Math.random() - 0.5);
    const crack = noise * Math.exp(-t * 28.0) * 0.95;
    const body = Math.sin(2 * Math.PI * (140 * Math.exp(-t * 9.0) + 48) * t) * Math.exp(-t * 8.5) * 0.72;
    const tail = noise * Math.exp(-t * 4.5) * 0.22;
    raw[i] = Math.tanh((crack + body + tail) * 1.6) * 0.95;
  }
  const rawPath = path.join(workDir, 'sfx_gun_raw.wav');
  await writeWav(raw, sr, rawPath);
  map.gun_raw = rawPath;

  // 2) Suppressed Shot (tight pneumatic thump + muted puff)
  const supLen = Math.floor(sr * 0.36);
  const sup = new Float32Array(supLen);
  for (let i = 0; i < supLen; i++) {
    const t = i / sr;
    const noise = (Math.random() - 0.5) * 2;
    const puff = noise * Math.exp(-t * 18.0) * 0.42;
    const thump = Math.sin(2 * Math.PI * (180 * Math.exp(-t * 16.0) + 65) * t) * Math.exp(-t * 14.0) * 0.58;
    const clack = Math.sin(2 * Math.PI * 1650 * t) * Math.exp(-t * 55.0) * 0.22;
    sup[i] = Math.tanh((puff + thump + clack) * 1.25) * 0.85;
  }
  const supPath = path.join(workDir, 'sfx_gun_suppressed.wav');
  await writeWav(sup, sr, supPath);
  map.gun_suppressed = supPath;

  // 3) Supersonic Whip Crack (bullet passing Mach 1)
  const snapLen = Math.floor(sr * 0.24);
  const snap = new Float32Array(snapLen);
  for (let i = 0; i < snapLen; i++) {
    const t = i / sr;
    const whip = (Math.random() - 0.5) * 2 * Math.exp(-t * 48.0) * 0.95;
    const ring = Math.sin(2 * Math.PI * (2400 * Math.exp(-t * 12) + 420) * t) * Math.exp(-t * 26.0) * 0.4;
    snap[i] = Math.tanh((whip + ring) * 1.4) * 0.88;
  }
  const snapPath = path.join(workDir, 'sfx_sonic_snap.wav');
  await writeWav(snap, sr, snapPath);
  map.sonic_snap = snapPath;

  return map;
}

async function buildDarkBallisticsBed(totalSec: number, outWav: string): Promise<void> {
  const sampleRate = 44100;
  const totalFrames = Math.max(sampleRate, Math.ceil(totalSec * sampleRate));
  const buf = Buffer.allocUnsafe(44 + totalFrames * 4);
  const chords = [
    [36.71, 73.42, 110.0, 174.61],
    [32.70, 65.41, 98.0, 155.56],
    [29.14, 58.27, 87.31, 146.83],
    [27.50, 55.0, 82.41, 130.81],
  ];
  for (let i = 0; i < totalFrames; i++) {
    const t = i / sampleRate;
    const bar = Math.floor(t / 2.2) % 4;
    const c = chords[bar];
    const pulse = 0.45 + 0.55 * Math.exp(-((t * 2.2) % 1) * 4.5);
    const sub = Math.sin(2 * Math.PI * c[0] * t) * 0.30 * pulse + Math.sin(2 * Math.PI * c[1] * t) * 0.14 * pulse;
    const ping = Math.sin(2 * Math.PI * c[3] * 4 * t) * 0.055 * Math.exp(-((t * 4.4) % 1) * 12.0);
    const padL = Math.sin(2 * Math.PI * c[2] * t) * 0.10;
    const padR = Math.sin(2 * Math.PI * (c[2] + 0.35) * t) * 0.10;
    const env = (t < 0.25 ? t / 0.25 : 1) * (totalSec - t < 1.0 ? Math.max(0, (totalSec - t) / 1.0) : 1) * 0.68;
    const l = Math.max(-1, Math.min(1, (sub + ping + padL) * env));
    const r = Math.max(-1, Math.min(1, (sub + ping + padR) * env));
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
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(totalFrames * 4, 40);
  await fs.writeFile(outWav, buf);
}

function buildBeatHtml(params: {
  beat: SilencerBeat;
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
    @font-face { font-family: 'SilenAnton'; src: url('${antonFontUri}') format('truetype'); }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${SW}px; height: ${SH}px; overflow: hidden;
      background: #080b10; color: #FFFFFF;
      font-family: 'SilenAnton', Impact, 'Arial Black', sans-serif;
    }
    .bg {
      position: absolute; inset: 0;
      background: radial-gradient(ellipse at 50% 48%, #1e2736 0%, #0e131b 58%, #06080d 100%);
    }
    #threeCanvas { position: absolute; left: 0; top: 0; width: ${SW}px; height: ${SH}px; z-index: 15; }
    .vig {
      position: absolute; inset: 0; z-index: 30; pointer-events: none;
      background: linear-gradient(180deg, rgba(5,7,11,0.52) 0%, rgba(5,7,11,0) 20%, rgba(5,7,11,0) 74%, rgba(5,7,11,0.78) 100%);
    }
    .grain {
      position: absolute; inset: 0; z-index: 35; pointer-events: none;
      background: url('${grainUri}') repeat; background-size: 540px 540px; opacity: 0.055;
    }
    /* MINIMAL moment-triggered key badges ONLY (no cluttered headlines/boxes!) */
    .moment-tag {
      position: absolute; z-index: 50;
      padding: 16px 36px; border-radius: 10px;
      font-family: 'SilenAnton', Impact, sans-serif;
      font-size: 62px; letter-spacing: 2px; line-height: 1;
      box-shadow: 0 18px 42px rgba(0,0,0,0.78);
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
      position: absolute; left: 58px; right: 58px; bottom: 215px; z-index: 70;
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
      if (window.__initSilencer3D) window.__initSilencer3D(${JSON.stringify(beat.mode)}, ${renderWidth}, ${renderHeight});
      const __easeBack = (x) => { const t = Math.max(0, Math.min(1, x)); return 1 + 2.65 * Math.pow(t - 1, 3) + 1.65 * Math.pow(t - 1, 2); };
      const __chunks = ${JSON.stringify(chunks)};
      const __tags = ${JSON.stringify(beat.tags)};

      window.__setFrameTime = (t, dur) => {
        const p = Math.min(0.999, Math.max(0, t / Math.max(0.4, dur)));
        if (window.__renderSilencerFrame) window.__renderSilencerFrame(t, dur);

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

function buildThumbnailHtml(params: {
  threeBundleCode: string;
  antonFontUri: string;
  grainUri: string;
  renderWidth: number;
  renderHeight: number;
}): string {
  // ZERO channel name on thumbnail — clean viral high-CTR curiosity cover!
  return `<!doctype html><html><head><style>
    @font-face { font-family: 'SilenAnton'; src: url('${params.antonFontUri}') format('truetype'); }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${SW}px; height: ${SH}px; overflow: hidden;
      background: #080b10; color: #FFFFFF; font-family: 'SilenAnton', Impact, sans-serif;
    }
    .bg { position: absolute; inset: 0; background: radial-gradient(circle at 50% 48%, #222b3c 0%, #0d121b 58%, #06080d 100%); }
    #threeCanvas { position: absolute; left: 0; top: 0; width: ${SW}px; height: ${SH}px; z-index: 15; }
    .vig { position: absolute; inset: 0; z-index: 30; background: linear-gradient(180deg, rgba(6,8,12,0.82) 0%, rgba(6,8,12,0) 28%, rgba(6,8,12,0) 72%, rgba(6,8,12,0.82) 100%); }
    .grain { position: absolute; inset: 0; z-index: 35; background: url('${params.grainUri}') repeat; background-size: 540px 540px; opacity: 0.06; }
    .hdr { position: absolute; top: 108px; left: 68px; right: 68px; z-index: 50; }
    .k { display: inline-block; background: #E11D48; padding: 10px 26px; border-radius: 8px; font-family: 'Inter', sans-serif; font-weight: 900; font-size: 32px; letter-spacing: 3px; margin-bottom: 16px; }
    .h1 { font-size: 120px; line-height: 0.94; text-shadow: 0 12px 30px rgba(0,0,0,0.92); }
    .h2 { font-size: 118px; line-height: 0.94; color: #00B8FF; text-shadow: 0 12px 34px rgba(0,184,255,0.45); }
    .num { position: absolute; bottom: 132px; left: 50%; transform: translateX(-50%); z-index: 50; background: #FACC15; color: #090B0E; padding: 16px 44px; border-radius: 12px; font-size: 62px; letter-spacing: 2px; box-shadow: 0 18px 40px rgba(0,0,0,0.8); white-space: nowrap; }
  </style></head><body>
    <div class="bg"></div>
    <canvas id="threeCanvas" width="${params.renderWidth}" height="${params.renderHeight}"></canvas>
    <div class="vig"></div>
    <div class="grain"></div>
    <div class="hdr">
      <div class="k">SILENCER MYTH</div>
      <div class="h1">PHIR BHI</div>
      <div class="h2">ITNI AWAAZ?!</div>
    </div>
    <div class="num">160 → 132 dB</div>
    <script>${params.threeBundleCode}</script>
  </body></html>`;
}

export async function produceSilencerShort(params: {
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

  updateJob(6, '3D Engine', 'Bundling curved PBR 3D pistol & cutaway K-baffle silencer...');
  const built = await esbuild.build({
    entryPoints: [path.resolve(process.cwd(), 'server', 'silencer3dClient.ts')],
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

  const sfxWavMap: Record<string, string> = await buildBallisticsSfx(workDir);
  for (const [key, fname] of Object.entries(MAYANK_SHORTS_LOCKED_SPEC.sfxMap)) {
    const srcPath = path.join(assetsRoot, 'sfx', fname);
    const normPath = path.join(workDir, `sfx_${key}.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', srcPath, '-af', 'volume=0.88,afade=t=in:st=0:d=0.01', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', normPath]);
    sfxWavMap[key] = normPath;
  }

  updateJob(16, 'AI Studio Voice', `Synthesizing ${SILENCER_BEATS.length} AI Studio Gemini TTS narration beats...`);
  const rawWavs: string[] = [];
  const rawDurs: number[] = [];
  for (let i = 0; i < SILENCER_BEATS.length; i++) {
    const { buf, fromCache } = await synthesizeUniformBaritoneWav(SILENCER_BEATS[i].spokenText);
    const rawPath = path.join(workDir, `vo_raw_${i}.wav`);
    await fs.writeFile(rawPath, buf);
    rawWavs.push(rawPath);
    rawDurs.push((await probeMedia(rawPath)).durationSec);
    updateJob(16 + Math.round(((i + 1) / SILENCER_BEATS.length) * 18), 'AI Studio Voice', `Voice beat ${i + 1}/${SILENCER_BEATS.length} ready (${rawDurs[i].toFixed(1)}s)`);
    if (!fromCache && i < SILENCER_BEATS.length - 1) await new Promise((r) => setTimeout(r, 250));
  }

  const beatPauseSec = 0.14;
  const endPauseSec = 0.35;
  const gapsTotal = beatPauseSec * (SILENCER_BEATS.length - 1) + endPauseSec;
  const rawSum = rawDurs.reduce((a, b) => a + b, 0);
  let tempo = 1.18;
  if (rawSum / tempo + gapsTotal > 45.0) tempo = Math.min(1.26, rawSum / (43.0 - gapsTotal));
  else if (rawSum / tempo + gapsTotal < 32.0) tempo = Math.max(0.98, rawSum / (36.0 - gapsTotal));

  const normWavs: string[] = [];
  const timings: Array<{ startSec: number; exactFrames: number; cutDurSec: number; beat: SilencerBeat }> = [];
  let frameCursor = 0;
  for (let i = 0; i < SILENCER_BEATS.length; i++) {
    const nw = path.join(workDir, `vo_norm_${i}.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawWavs[i], '-af', `atempo=${tempo.toFixed(3)}`, '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', nw]);
    const dur = (await probeMedia(nw)).durationSec;
    normWavs.push(nw);
    const desired = dur + (i === SILENCER_BEATS.length - 1 ? endPauseSec : beatPauseSec);
    const exactFrames = Math.max(30, Math.round(desired * FPS));
    timings.push({ startSec: frameCursor / FPS, exactFrames, cutDurSec: exactFrames / FPS, beat: SILENCER_BEATS[i] });
    frameCursor += exactFrames;
  }

  const totalDurSec = frameCursor / FPS;
  updateJob(40, 'Audio Master', `Mastering ${totalDurSec.toFixed(1)}s gunfire Foley + dark tech bed (-14 LUFS)...`);

  const voiceInputs = timings.map((t, idx) => ({ path: normWavs[idx], startSec: t.startSec, gain: 1.82 }));
  const sfxInputs: Array<{ path: string; startSec: number; gain: number }> = [];
  timings.forEach((t) => {
    for (const cue of t.beat.sfxCues) {
      if (!sfxWavMap[cue.kind]) continue;
      sfxInputs.push({ path: sfxWavMap[cue.kind], startSec: Math.max(0, t.startSec + cue.offsetFrac * t.cutDurSec), gain: cue.gain ?? 0.85 });
    }
  });

  const voiceTrackWav = path.join(workDir, 'voice_track.wav');
  const sfxTrackWav = path.join(workDir, 'sfx_track.wav');
  const musicWav = path.join(workDir, 'music_dark.wav');
  const rawMixedWav = path.join(workDir, 'raw_mixed.wav');
  const finalAudioWav = path.join(workDir, 'final_lufs14.wav');

  await assembleStereoPcmTrack(voiceInputs, totalDurSec, voiceTrackWav);
  await assembleStereoPcmTrack(sfxInputs, totalDurSec, sfxTrackWav);
  await buildDarkBallisticsBed(totalDurSec, musicWav);

  const mixFilter =
    '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.72[mus];' +
    '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=3[vsc1][vsc2][vmix];' +
    '[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.88[sfx];' +
    '[mus][vsc1]sidechaincompress=threshold=0.030:ratio=2.0:attack=16:release=240[mus_duck];' +
    '[sfx][vsc2]sidechaincompress=threshold=0.028:ratio=2.4:attack=10:release=160[sfx_duck];' +
    '[mus_duck][vmix][sfx_duck]amix=inputs=3:duration=first:dropout_transition=1:normalize=0,alimiter=limit=0.96[outa]';

  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', musicWav, '-i', voiceTrackWav, '-i', sfxTrackWav, '-filter_complex', mixFilter, '-map', '[outa]', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', rawMixedWav]);
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawMixedWav, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=7', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', finalAudioWav]);

  const safeSlug = `silencer-short-${job.id}`;
  const finalFilename = `${safeSlug}.mp4`;
  const thumbFilename = `${safeSlug}-thumb.jpg`;
  const finalOutPath = path.join(outputDir, finalFilename);
  const thumbOutPath = path.join(outputDir, thumbFilename);

  const browser: Browser = await chromium.launch({
    executablePath: '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--renderer-process-limit=1', '--js-flags=--max-old-space-size=256'],
  });

  try {
    updateJob(48, '3D Cover Art', 'Rendering clean unbranded 1080x1920 Silencer Cutaway cover...');
    const thumbPage = await browser.newPage({ viewport: { width: SW, height: SH }, deviceScaleFactor: 1 });
    try {
      await thumbPage.setContent(buildThumbnailHtml({ threeBundleCode, antonFontUri, grainUri, renderWidth: 1080, renderHeight: 1920 }), { waitUntil: 'load' });
      await thumbPage.evaluate(async () => {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        const w = window as unknown as { __initSilencer3D?: (m: string, width: number, height: number) => void; __renderSilencerFrame?: (t: number, d: number) => void };
        if (w.__initSilencer3D) w.__initSilencer3D('thumb', 1080, 1920);
        if (w.__renderSilencerFrame) w.__renderSilencerFrame(0.5, 1.0);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      });
      await thumbPage.screenshot({ path: thumbOutPath, type: 'jpeg', quality: 94 });
      await thumbPage.evaluate(() => {
        const w = window as unknown as { __disposeSilencer3D?: () => void };
        if (w.__disposeSilencer3D) w.__disposeSilencer3D();
      }).catch(() => {});
    } finally {
      await thumbPage.close().catch(() => {});
    }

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
            else reject(new Error(`Silencer beat ${i} encode failed (${code}): ${stderr.slice(-300)}`));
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
          const w = window as unknown as { __disposeSilencer3D?: () => void };
          if (w.__disposeSilencer3D) w.__disposeSilencer3D();
        }).catch(() => {});
        const cutProbe = await probeMedia(cutMp4);
        if (cutProbe.durationSec <= 0.5) throw new Error(`Cut ${i} invalid duration`);
      } finally {
        await page.close().catch(() => {});
      }
      cutFiles.push(cutMp4);
    }

    updateJob(93, 'Final Mux', 'Muxing 1080x1920 H.264 + AAC -14 LUFS + attached_pic cover...');
    const concatList = path.join(workDir, 'concat.txt');
    await fs.writeFile(concatList, cutFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');
    const vidOnly = path.join(workDir, 'video_only.mp4');
    await runCmd('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', concatList, '-i', finalAudioWav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', vidOnly], 120000);
    await runCmd('ffmpeg', ['-y', '-i', vidOnly, '-i', thumbOutPath, '-map', '0:v:0', '-map', '0:a:0', '-map', '1:v:0', '-c:v:0', 'copy', '-c:a:0', 'copy', '-c:v:1', 'mjpeg', '-disposition:v:1', 'attached_pic', '-movflags', '+faststart', finalOutPath], 120000);

    const probe = await probeMedia(finalOutPath);
    if (probe.videoCodec !== 'h264' || probe.audioCodec !== 'aac' || probe.width !== 1080 || probe.height !== 1920) {
      throw new Error(`Silencer Short FFprobe check failed: ${JSON.stringify(probe)}`);
    }

    await saveProjectCheckpoint({
      jobId: job.id,
      topic: job.title,
      categoryName: job.categoryName,
      format: '9:16',
      targetDurationLabel: `${probe.durationSec.toFixed(0)} seconds`,
      routeEndpoint: '/api/render-silencer-short',
      status: 'completed',
      progress: 100,
      stage: 'Verified & Ready',
      completedSteps: ['3d_bundle_ready', 'ai_studio_voice_ready', 'audio_mastered', 'thumbnail_attached', 'final_mp4_verified'],
      nextStep: 'Completed',
      beatCount: SILENCER_BEATS.length,
      completedBeats: SILENCER_BEATS.map((_, i) => i),
      workDir,
      seoPack: SILENCER_SEO_PACK,
      videoUrl: `/outputs/${finalFilename}`,
      thumbnailUrl: `/outputs/${thumbFilename}`,
      downloadName: finalFilename,
      durationSec: probe.durationSec,
      updatedAt: new Date().toISOString(),
    });

    updateJob(100, 'Verified & Ready', `Rendered ${probe.durationSec.toFixed(1)}s 1080x1920 Silencer Cutaway Short.`);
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
