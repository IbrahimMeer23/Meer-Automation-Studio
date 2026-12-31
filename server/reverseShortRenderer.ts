import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { chromium, type Browser } from 'playwright';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import { assembleStereoPcmTrack, synthesizeUniformBaritoneWav } from './fakeGuruRenderer.ts';
import type { Gearbox3dMode } from './gearbox3dClient.ts';
import { probeMedia, runCmd } from './media.ts';
import { MAYANK_SHORTS_LOCKED_SPEC, MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { ProbeResult, ProductionJob } from './types.ts';

const SW = 1080;
const SH = 1920;
const FPS = 20;

const IMAGES_DIR = path.resolve(process.cwd(), 'src', 'assets', 'images');
const GEMINI_THUMB_SOURCE = path.join(IMAGES_DIR, 'rev_cover_thumb_1797695906172.jpg');

const SCENE_SOURCES = {
  highway_hook: path.join(IMAGES_DIR, 'rev_beat1_highway_1797695907141.jpg'),
  gear_shift: path.join(IMAGES_DIR, 'rev_beat2_shift_clean_1797695942859.jpg'),
  transmission_cutaway: path.join(IMAGES_DIR, 'rev_beat3_cutaway_1797695907957.jpg'),
  tcu_safety_lock: path.join(IMAGES_DIR, 'rev_beat4_tcu_lock_1797695927133.jpg'),
  chase_skid: path.join(IMAGES_DIR, 'rev_beat5_chase_clean_1797695942661.jpg'),
  cute_puppy_cta: path.join(IMAGES_DIR, 'rev_cta_puppy_1797695908452.jpg'),
} as const;

export type ReverseSceneKey = keyof typeof SCENE_SOURCES;

export const REVERSE_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'Reverse Gear at 120 km/h?! 😱🚗',
    '120 Ki Speed Par Reverse Daal Do To? 😳',
    'Inside Your Gearbox in 3D! ⚡',
    'Car Reverse Mein Daali To Kya Hoga? 🔥',
  ],
  description:
    'Socho agar aap 120 km/h par chal rahi car mein galti se Reverse gear daal do — to kya hoga?\n\n1️⃣ X-ray & 3D clash: purani manual cars mein steel gears seedha takra kar chingariyan nikaalte hain.\n2️⃣ 3D TCU lock: modern automatic cars mein smart microchip hydraulic brass pin se Reverse block kar deti hai.\n3️⃣ Sahi move: turant Neutral (N) par shift karke smooth brake lo!\n\nSach batao — aap automatic car chalate ho ya manual, aur kya kabhi galti se galat gear lagaya hai? Comment mein batana! 👇\n\n#CarFacts #3DCutaway #Gearbox #Shorts',
  tags: 'reverse gear at 120 kmh, car reverse gear at high speed, 3d gearbox explainer, automatic vs manual reverse lock, transmission cutaway urdu',
  hashtags: ['#CarFacts', '#3DCutaway', '#Gearbox', '#Shorts'],
  pinnedComment:
    'Sach batao — aap automatic car chalate ho ya manual, aur kya kabhi galti se galat gear lagaya hai? Comment mein batana! 👇',
};

interface MomentTag {
  id: string;
  text: string;
  bg: string;
  fg: string;
  topPx: number;
  startFrac: number;
  endFrac: number;
}

interface ReverseBeat {
  id: string;
  scene: ReverseSceneKey;
  mode3d?: Gearbox3dMode;
  spokenText: string;
  tags: MomentTag[];
  sfxCues: Array<{ kind: string; offsetFrac: number; gain?: number }>;
  motion: 'dolly_push' | 'whip_slam' | 'cutaway_sparks' | 'chase_drift' | 'puppy_zoom' | 'three_d';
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

// HYBRID: GTA-6 photorealistic cinema + REAL 3D Three.js mechanical cutaways + new ending question!
const REVERSE_BEATS: ReverseBeat[] = [
  {
    id: 'rev_01_hook',
    scene: 'highway_hook',
    motion: 'dolly_push',
    spokenText:
      'Socho agar aap 120 ki speed par car mein galti se reverse gear daal do, to kya hoga? Chalo dekhte hain!',
    tags: [
      { id: 't_120', text: '120 KM/H', bg: '#F59E0B', fg: '#090B0E', topPx: 270, startFrac: 0.14, endFrac: 0.62 },
      { id: 't_rev', text: 'REVERSE?!', bg: '#E11D48', fg: '#FFFFFF', topPx: 270, startFrac: 0.65, endFrac: 0.96 },
    ],
    sfxCues: [
      { kind: 'engine_cruise', offsetFrac: 0.0, gain: 0.72 },
      { kind: 'whoosh', offsetFrac: 0.16, gain: 0.52 },
      { kind: 'warning_beep', offsetFrac: 0.66, gain: 0.85 },
    ],
  },
  {
    id: 'rev_02_shift',
    scene: 'gear_shift',
    motion: 'whip_slam',
    spokenText:
      'Jaise hi aap shifter ko R par dhakelte ho, car ka gearbox ulta ghoomne ki koshish karta hai.',
    tags: [
      { id: 't_r_slam', text: 'D → R SLAM', bg: '#E11D48', fg: '#FFFFFF', topPx: 280, startFrac: 0.18, endFrac: 0.88 },
    ],
    sfxCues: [
      { kind: 'engine_cruise', offsetFrac: 0.0, gain: 0.58 },
      { kind: 'gear_clunk', offsetFrac: 0.22, gain: 0.95 },
      { kind: 'warning_beep', offsetFrac: 0.36, gain: 0.78 },
    ],
  },
  {
    id: 'rev_03_cutaway_photo',
    scene: 'transmission_cutaway',
    motion: 'cutaway_sparks',
    spokenText:
      'Car ke neeche ghoomta steel driveshaft aur gears us waqt poori raftaar par aage ja rahe hote hain.',
    tags: [
      { id: 't_xray', text: 'X-RAY VIEW', bg: '#F59E0B', fg: '#090B0E', topPx: 265, startFrac: 0.16, endFrac: 0.90 },
    ],
    sfxCues: [
      { kind: 'whoosh', offsetFrac: 0.05, gain: 0.58 },
      { kind: 'engine_cruise', offsetFrac: 0.0, gain: 0.62 },
    ],
  },
  {
    id: 'rev_04_3d_clash',
    scene: 'transmission_cutaway',
    mode3d: 'gear_clash_3d',
    motion: 'three_d',
    spokenText:
      '3D mein dekho: purani manual car mein reverse gear seedha tez ghoomte gear se takrata hai — chingariyon ke saath teeth toot sakte hain!',
    tags: [
      { id: 't_3d_grind', text: '3D GEAR CLASH', bg: '#F97316', fg: '#FFFFFF', topPx: 255, startFrac: 0.12, endFrac: 0.92 },
    ],
    sfxCues: [
      { kind: 'whoosh', offsetFrac: 0.02, gain: 0.52 },
      { kind: 'gear_grind', offsetFrac: 0.24, gain: 0.96 },
      { kind: 'spark_crack', offsetFrac: 0.44, gain: 0.90 },
    ],
  },
  {
    id: 'rev_05_3d_tcu',
    scene: 'tcu_safety_lock',
    mode3d: 'tcu_lock_3d',
    motion: 'three_d',
    spokenText:
      'Lekin modern car mein ye smart computer chip turant ek brass pin aage bhej kar reverse rod ko physically lock kar deta hai!',
    tags: [
      { id: 't_3d_lock', text: '3D SAFETY LOCK', bg: '#06B6D4', fg: '#07111A', topPx: 255, startFrac: 0.14, endFrac: 0.92 },
    ],
    sfxCues: [
      { kind: 'tcu_chime', offsetFrac: 0.10, gain: 0.85 },
      { kind: 'solenoid_lock', offsetFrac: 0.36, gain: 0.95 },
      { kind: 'click', offsetFrac: 0.58, gain: 0.62 },
    ],
  },
  {
    id: 'rev_06_chase',
    scene: 'chase_skid',
    motion: 'chase_drift',
    spokenText:
      'Agar tires lock ho jayein, to turant Neutral par shift karo aur halke brakes lo — car seedhi control mein aa jayegi!',
    tags: [
      { id: 't_skid', text: 'TIRES LOCK', bg: '#E11D48', fg: '#FFFFFF', topPx: 270, startFrac: 0.10, endFrac: 0.48 },
      { id: 't_neutral', text: 'SHIFT TO N', bg: '#10B981', fg: '#051510', topPx: 270, startFrac: 0.52, endFrac: 0.95 },
    ],
    sfxCues: [
      { kind: 'tire_screech', offsetFrac: 0.04, gain: 0.85 },
      { kind: 'gear_clunk', offsetFrac: 0.54, gain: 0.86 },
      { kind: 'whoosh', offsetFrac: 0.70, gain: 0.48 },
    ],
  },
  {
    id: 'rev_07_puppy_cta',
    scene: 'cute_puppy_cta',
    motion: 'puppy_zoom',
    spokenText:
      'Sach batao — aap automatic car chalate ho ya manual, aur kya kabhi aapne galti se galat gear lagaya hai? Comment mein batana — aur is pyare se puppy ke liye ek subscribe zaroor kar dena!',
    tags: [],
    showSubButton: true,
    sfxCues: [
      { kind: 'soft_chime', offsetFrac: 0.06, gain: 0.74 },
      { kind: 'pop', offsetFrac: 0.52, gain: 0.68 },
      { kind: 'button_click', offsetFrac: 0.72, gain: 0.95 },
      { kind: 'ding', offsetFrac: 0.74, gain: 0.86 },
    ],
  },
];

async function fileToDataUri(filePath: string, mime: string): Promise<string> {
  const buf = await fs.readFile(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

function writeStereoWav(samplesL: Float32Array, samplesR: Float32Array, sampleRate: number, outPath: string): Promise<void> {
  const n = samplesL.length;
  const dataBytes = n * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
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
  buf.writeUInt32LE(dataBytes, 40);
  let off = 44;
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, samplesL[i]));
    const r = Math.max(-1, Math.min(1, samplesR[i]));
    buf.writeInt16LE(Math.round(l * 32767), off);
    buf.writeInt16LE(Math.round(r * 32767), off + 2);
    off += 4;
  }
  return fs.writeFile(outPath, buf);
}

async function buildAutoFoleySfx(workDir: string): Promise<Record<string, string>> {
  const SR = 44100;
  const out: Record<string, string> = {};
  const make = async (name: string, durSec: number, fn: (t: number, p: number, i: number) => [number, number]) => {
    const n = Math.floor(SR * durSec);
    const L = new Float32Array(n);
    const R = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const [lv, rv] = fn(i / SR, i / Math.max(1, n - 1), i);
      L[i] = lv;
      R[i] = rv;
    }
    const pth = path.join(workDir, `sfx_${name}.wav`);
    await writeStereoWav(L, R, SR, pth);
    out[name] = pth;
  };

  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  await make('engine_cruise', 6.8, (t, p) => {
    const env = Math.min(1, p * 12) * Math.min(1, (1 - p) * 10);
    const v8 =
      Math.sin(2 * Math.PI * 64 * t) * 0.22 +
      Math.sin(2 * Math.PI * 96 * t) * 0.14 +
      Math.sin(2 * Math.PI * 128 * t + Math.sin(t * 9) * 0.4) * 0.08;
    const road = rand() * 0.045;
    const s = (v8 + road) * env * 0.46;
    return [s * 1.02, s * 0.98];
  });

  await make('gear_clunk', 0.42, (t, p) => {
    const env1 = Math.exp(-t * 28);
    const env2 = t > 0.07 ? Math.exp(-(t - 0.07) * 24) : 0;
    const low = Math.sin(2 * Math.PI * (145 - p * 55) * t) * env1 * 0.65;
    const snap = (rand() * 0.45 + Math.sin(2 * Math.PI * 920 * t) * 0.35) * env2;
    return [low + snap * 0.9, low + snap * 1.05];
  });

  await make('gear_grind', 2.4, (t, p) => {
    const env = Math.min(1, p * 18) * Math.exp(-p * 1.15);
    const teeth = Math.sign(Math.sin(2 * Math.PI * (190 + Math.sin(t * 22) * 35) * t)) * 0.22;
    const scrape = (Math.sin(2 * Math.PI * 1380 * t) + Math.sin(2 * Math.PI * 2140 * t)) * 0.12;
    const grit = rand() * 0.34;
    const s = (teeth + scrape + grit) * env * 0.56;
    return [s * (0.95 + 0.08 * Math.sin(t * 17)), s * (0.95 - 0.08 * Math.sin(t * 17))];
  });

  await make('spark_crack', 1.2, (t, p) => {
    const burst = Math.pow(Math.max(0, Math.sin(t * 43) * Math.sin(t * 19 + 0.8)), 4);
    const env = Math.exp(-p * 2.2) * (0.25 + burst * 1.4);
    const s = (rand() * 0.52 + Math.sin(2 * Math.PI * 3100 * t) * 0.18) * env * 0.48;
    return [s * 1.08, s * 0.88];
  });

  await make('warning_beep', 0.65, (t) => {
    const gate = t < 0.16 || (t > 0.26 && t < 0.42);
    const s = gate ? Math.sin(2 * Math.PI * 1180 * t) * 0.32 + Math.sin(2 * Math.PI * 1770 * t) * 0.10 : 0;
    return [s, s];
  });

  await make('tcu_chime', 0.72, (t, p) => {
    const env = Math.exp(-p * 3.8) * Math.min(1, p * 40);
    const freq = t < 0.18 ? 784 : 1174;
    const s = (Math.sin(2 * Math.PI * freq * t) * 0.36 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.11) * env;
    return [s, s * 0.96];
  });

  await make('solenoid_lock', 0.45, (t) => {
    const env = Math.exp(-t * 22);
    const clack = (Math.sin(2 * Math.PI * 480 * t) * 0.42 + rand() * 0.34) * env;
    const lock = t > 0.08 ? Math.sin(2 * Math.PI * 210 * (t - 0.08)) * Math.exp(-(t - 0.08) * 20) * 0.52 : 0;
    return [clack + lock, clack * 0.92 + lock];
  });

  await make('tire_screech', 2.6, (t, p) => {
    const env = Math.min(1, p * 16) * Math.exp(-p * 1.1);
    const screech =
      Math.sin(2 * Math.PI * (1480 + Math.sin(t * 7) * 55) * t) * 0.20 +
      Math.sin(2 * Math.PI * (2240 + Math.sin(t * 11) * 70) * t) * 0.14 +
      rand() * 0.24;
    const s = screech * env * 0.48;
    return [s * 0.94, s * 1.06];
  });

  await make('soft_chime', 0.85, (t, p) => {
    const env = Math.min(1, p * 30) * Math.exp(-p * 4.2);
    const s = (Math.sin(2 * Math.PI * 660 * t) * 0.30 + Math.sin(2 * Math.PI * 990 * t) * 0.16) * env;
    return [s, s];
  });

  await make('button_click', 0.14, (t) => {
    const env = Math.exp(-t * 68);
    const s = (Math.sin(2 * Math.PI * 1620 * t) * 0.55 + rand() * 0.42) * env;
    return [s, s];
  });

  return out;
}

function buildBeatHtml(params: {
  beat: ReverseBeat;
  imageUri: string;
  threeBundleCode: string;
  antonFontUri: string;
  grainUri: string;
}): string {
  const { beat, imageUri, threeBundleCode, antonFontUri, grainUri } = params;
  const chunks = buildCaptionChunks(beat.spokenText);
  const is3d = Boolean(beat.mode3d);

  const tagsHtml = beat.tags
    .map(
      (tg) => `<div id="${tg.id}" class="moment-tag" style="top:${tg.topPx}px;background:${tg.bg};color:${tg.fg};">
        <span>${tg.text}</span>
      </div>`
    )
    .join('');

  const subWidgetHtml = beat.showSubButton
    ? `<div id="subWidget" style="position:absolute;left:50%;top:290px;transform:translateX(-50%);opacity:0;z-index:42;pointer-events:none;">
        <div id="kissBurst" style="position:absolute;left:50%;top:-26px;transform:translateX(-50%);font-size:96px;opacity:0;filter:drop-shadow(0 8px 18px rgba(0,0,0,0.6));">❤️</div>
        <div id="subBtn" style="display:flex;align-items:center;gap:22px;padding:28px 66px;border-radius:999px;background:#E11D48;color:#FFFFFF;font-family:'Anton',Impact,sans-serif;font-size:74px;letter-spacing:2px;box-shadow:0 18px 46px rgba(0,0,0,0.72),0 0 38px rgba(225,29,72,0.58);white-space:nowrap;">
          <span id="subBtnText">SUBSCRIBE</span>
          <span id="bellIcon" style="display:inline-block;font-size:66px;transform-origin:50% 10%;">🔔</span>
        </div>
        <svg id="cursorSvg" width="90" height="90" viewBox="0 0 24 24" style="position:absolute;left:380px;top:170px;filter:drop-shadow(0 8px 14px rgba(0,0,0,0.88));">
          <path d="M5 3l14 9-6.5 1.8L16 20l-2.6 1.2L10 15l-5 4V3z" fill="#FFFFFF" stroke="#0B0F17" stroke-width="1.6" stroke-linejoin="round"/>
        </svg>
      </div>`
    : '';

  return `<!DOCTYPE html>
  <html><head><meta charset="utf-8"><style>
    @font-face { font-family:'Anton'; src:url('${antonFontUri}') format('truetype'); }
    *{box-sizing:border-box;margin:0;padding:0;}
    html,body{width:${SW}px;height:${SH}px;overflow:hidden;background:#07090e;font-family:'Inter',system-ui,sans-serif;}
    #stage{position:relative;width:${SW}px;height:${SH}px;overflow:hidden;background:#07090e;}
    #bgWrap{position:absolute;inset:-40px;transform-origin:50% 50%;will-change:transform;}
    #bgImg{width:100%;height:100%;object-fit:cover;display:block;}
    #fxCanvas{position:absolute;inset:0;width:${SW}px;height:${SH}px;z-index:16;pointer-events:none;}
    #vignette{position:absolute;inset:0;z-index:18;pointer-events:none;background:radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 48%, rgba(0,0,0,0.52) 100%), linear-gradient(180deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0) 20%, rgba(0,0,0,0) 74%, rgba(0,0,0,0.78) 100%);}
    #flashOverlay{position:absolute;inset:0;z-index:20;pointer-events:none;opacity:0;}
    #grain{position:absolute;inset:0;z-index:22;opacity:0.06;mix-blend-mode:screen;background:url('${grainUri}') repeat;pointer-events:none;}
    .moment-tag{
      position:absolute;left:50%;transform:translateX(-50%);opacity:0;z-index:34;
      font-family:'Anton',Impact,sans-serif;font-size:66px;letter-spacing:2px;
      padding:16px 46px;border-radius:18px;white-space:nowrap;
      box-shadow:0 16px 42px rgba(0,0,0,0.72), 0 0 0 3px rgba(255,255,255,0.22) inset;
    }
    #captionBar{
      position:absolute;left:54px;right:54px;bottom:145px;z-index:40;text-align:center;
      font-family:'Inter',system-ui,sans-serif;font-weight:900;font-size:58px;line-height:1.18;
      letter-spacing:-0.5px;color:#FFFFFF;
      text-shadow:0 4px 18px rgba(0,0,0,0.95), 0 0 6px rgba(0,0,0,0.95), 0 2px 0 #000000;
    }
    .caption-word{display:inline-block;margin:0 8px;transition:none;}
    .caption-active{color:#FACC15;transform:scale(1.08);}
  </style></head>
  <body>
    <div id="stage">
      ${is3d
        ? `<canvas id="glCanvas" width="480" height="854" style="position:absolute;inset:0;width:${SW}px;height:${SH}px;display:block;"></canvas>`
        : `<div id="bgWrap"><img id="bgImg" src="${imageUri}" /></div>`}
      <canvas id="fxCanvas" width="${SW}" height="${SH}"></canvas>
      <div id="vignette"></div>
      <div id="flashOverlay"></div>
      <div id="grain"></div>
      ${tagsHtml}
      ${subWidgetHtml}
      <div id="captionBar"><span id="captionLine"></span></div>
    </div>
    ${is3d ? `<script>${threeBundleCode}</script>` : ''}
    <script>
      const __motion = ${JSON.stringify(beat.motion)};
      const __mode3d = ${JSON.stringify(beat.mode3d ?? null)};
      const __tags = ${JSON.stringify(beat.tags)};
      const __chunks = ${JSON.stringify(chunks)};
      const __showSub = ${JSON.stringify(Boolean(beat.showSubButton))};
      if (__mode3d && window.__initGearbox3D) {
        window.__initGearbox3D(__mode3d, 480, 854);
      }

      function __easeOut(x){ return 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3); }
      function __easeBack(x){ const c1=1.70158, c3=c1+1; return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2); }

      const canvas = document.getElementById('fxCanvas');
      const ctx = canvas.getContext('2d');
      const sparks = [];
      for (let i = 0; i < 48; i++) {
        sparks.push({
          ang: (i * 0.37) % 1.4 - 0.55,
          spd: 260 + ((i * 97) % 540),
          phase: (i * 0.13) % 1,
          size: 3 + ((i * 13) % 6),
        });
      }

      window.__setFrameTime = function(t, dur) {
        const p = Math.max(0, Math.min(1, dur > 0 ? t / dur : 0));
        const bgWrap = document.getElementById('bgWrap');
        const flash = document.getElementById('flashOverlay');
        ctx.clearRect(0, 0, ${SW}, ${SH});

        let sc = 1.0, tx = 0, ty = 0, rot = 0;
        let flashCol = 'rgba(255,255,255,0)', flashOp = 0;

        if (__mode3d && window.__renderGearboxFrame) {
          window.__renderGearboxFrame(t, dur);
        } else if (__motion === 'dolly_push') {
          sc = 1.04 + p * 0.12;
          tx = Math.sin(t * 2.2) * 8 - p * 18 + Math.sin(t * 36) * 2.2;
          ty = Math.cos(t * 1.9) * 5 + Math.cos(t * 42) * 1.8;
          ctx.save();
          ctx.strokeStyle = 'rgba(255,215,150,0.16)';
          ctx.lineWidth = 2.5;
          for (let i = 0; i < 14; i++) {
            const side = i % 2 === 0 ? -1 : 1;
            const y = ((i * 173 + t * 900) % 1920);
            const x0 = side < 0 ? 15 + (i * 19) % 110 : ${SW} - 15 - (i * 19) % 110;
            ctx.beginPath();
            ctx.moveTo(x0, y);
            ctx.lineTo(x0 + side * 42, y + 110);
            ctx.stroke();
          }
          ctx.restore();
          if (p > 0.64 && p < 0.78) {
            flashCol = 'rgba(225,29,72,1)';
            flashOp = Math.sin((p - 0.64) / 0.14 * Math.PI) * 0.24;
          }
        } else if (__motion === 'whip_slam') {
          const whip = __easeOut(Math.min(1, p / 0.16));
          tx = (1 - whip) * 110;
          sc = 1.08 + p * 0.12;
          if (p >= 0.20 && p < 0.42) {
            const s = Math.exp(-(p - 0.20) * 14);
            tx += Math.sin(t * 68) * 18 * s;
            ty += Math.cos(t * 58) * 14 * s;
            rot = Math.sin(t * 52) * 0.9 * s;
            flashCol = 'rgba(225,29,72,1)';
            flashOp = s * 0.30;
          }
        } else if (__motion === 'cutaway_sparks') {
          sc = 1.06 + p * 0.13;
          tx = Math.sin(t * 2.5) * 6 - p * 14;
          ty = Math.sin(t * 48) * 2.8;
          const ox = 615, oy = 1045;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (const sp of sparks) {
            const life = (t * 1.45 + sp.phase) % 1;
            const d = life * sp.spd;
            const x = ox + Math.cos(sp.ang) * d;
            const y = oy + Math.sin(sp.ang) * d + life * life * 170;
            const alpha = (1 - life) * 0.95;
            ctx.strokeStyle = 'rgba(255,' + Math.round(140 + (1 - life) * 105) + ',40,' + alpha.toFixed(3) + ')';
            ctx.lineWidth = sp.size * (1 - life * 0.5);
            ctx.beginPath();
            ctx.moveTo(x - Math.cos(sp.ang) * 22, y - Math.sin(sp.ang) * 22);
            ctx.lineTo(x, y);
            ctx.stroke();
          }
          ctx.restore();
        } else if (__motion === 'chase_drift') {
          sc = 1.07 + p * 0.11;
          tx = Math.sin(t * 1.9) * 26 - p * 18;
          rot = Math.sin(t * 2.1) * 1.15;
          if (p < 0.35) {
            tx += Math.sin(t * 54) * 7.5;
            ty += Math.cos(t * 47) * 5.0;
          }
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const pulse = 0.14 + 0.08 * Math.sin(t * 14);
          const g = ctx.createRadialGradient(480, 1020, 20, 480, 1020, 460);
          g.addColorStop(0, 'rgba(239,68,68,' + pulse.toFixed(3) + ')');
          g.addColorStop(1, 'rgba(239,68,68,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 560, ${SW}, 920);
          ctx.restore();
        } else if (__motion === 'puppy_zoom') {
          sc = 1.03 + p * 0.09;
          ty = -p * 18;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 12; i++) {
            const bx = ((i * 197 + Math.sin(t * 0.7 + i) * 60) % ${SW});
            const by = ((i * 251 - t * 28 + 2000) % ${SH});
            const r = 6 + (i % 4) * 5;
            const g = ctx.createRadialGradient(bx, by, 1, bx, by, r);
            g.addColorStop(0, 'rgba(253,224,71,0.32)');
            g.addColorStop(1, 'rgba(253,224,71,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(bx, by, r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        if (bgWrap) {
          bgWrap.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) rotate(' + rot.toFixed(2) + 'deg) scale(' + sc.toFixed(4) + ')';
        }
        if (flash) {
          flash.style.background = flashCol;
          flash.style.opacity = flashOp.toFixed(3);
        }

        for (const tg of __tags) {
          const el = document.getElementById(tg.id);
          if (!el) continue;
          if (p < tg.startFrac || p > tg.endFrac) {
            el.style.opacity = '0';
          } else {
            const enter = Math.min(1, (p - tg.startFrac) / 0.06);
            const exit = Math.min(1, (tg.endFrac - p) / 0.06);
            const scTag = 0.70 + 0.30 * __easeBack(enter);
            el.style.opacity = String(Math.min(enter, exit));
            el.style.transform = 'translateX(-50%) scale(' + scTag.toFixed(3) + ')';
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
            if (p < 0.48) {
              sw.style.opacity = '0';
            } else {
              const enter = Math.min(1, (p - 0.48) / 0.07);
              sw.style.opacity = String(enter);
              const clicked = p >= 0.72;
              const pressScale = (p >= 0.70 && p < 0.76) ? 0.88 : (0.78 + 0.22 * __easeBack(enter));
              sw.style.transform = 'translateX(-50%) scale(' + pressScale.toFixed(3) + ')';

              const cp = Math.min(1, Math.max(0, (p - 0.52) / 0.18));
              cur.style.left = (390 - cp * 165).toFixed(1) + 'px';
              cur.style.top = (185 - cp * 125).toFixed(1) + 'px';

              if (clicked) {
                btn.style.background = '#1e293b';
                btn.style.boxShadow = '0 14px 36px rgba(0,0,0,0.72), 0 0 0 5px rgba(250,204,21,0.82)';
                txt.textContent = 'SUBSCRIBED';
                const ring = Math.sin((p - 0.72) * 58) * Math.max(0, 1 - (p - 0.72) * 3.5) * 28;
                bell.style.transform = 'rotate(' + ring.toFixed(1) + 'deg)';
                const kp = Math.min(1, (p - 0.72) / 0.22);
                kiss.style.opacity = String(Math.sin(kp * Math.PI));
                kiss.style.top = (-24 - kp * 120).toFixed(1) + 'px';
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

export async function produceReverseShort(params: {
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
  await fs.mkdir(outputDir, { recursive: true });

  updateJob(6, 'Assets', 'Bundling 3D gearbox/solenoid explainers & loading GTA-6 scenes...');
  const built3d = await esbuild.build({
    entryPoints: [path.resolve(process.cwd(), 'server', 'gearbox3dClient.ts')],
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
    platform: 'browser',
    target: 'es2022',
  });
  const threeBundleCode = built3d.outputFiles[0].text;

  const assetsRoot = path.resolve(process.cwd(), MAYANK_SHORTS_LOCKED_SPEC.assetsRoot);
  const [grainUri, antonFontUri] = await Promise.all([
    fileToDataUri(path.join(assetsRoot, 'textures', 'grain.png'), 'image/png'),
    fileToDataUri(path.join(assetsRoot, 'fonts', 'Anton-Regular.ttf'), 'font/ttf'),
  ]);

  const sceneUris = {} as Record<ReverseSceneKey, string>;
  for (const [key, filePath] of Object.entries(SCENE_SOURCES) as Array<[ReverseSceneKey, string]>) {
    sceneUris[key] = await fileToDataUri(filePath, 'image/jpeg');
  }

  const sfxWavMap: Record<string, string> = await buildAutoFoleySfx(workDir);
  for (const [key, fname] of Object.entries(MAYANK_SHORTS_LOCKED_SPEC.sfxMap)) {
    const srcPath = path.join(assetsRoot, 'sfx', fname);
    const normPath = path.join(workDir, `sfx_${key}.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', srcPath, '-af', 'volume=0.88,afade=t=in:st=0:d=0.01', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', normPath]);
    sfxWavMap[key] = normPath;
  }

  updateJob(16, 'AI Studio Voice', `Synthesizing ${REVERSE_BEATS.length} uniform Gemini Charon narration beats...`);
  const rawWavs: string[] = [];
  const rawDurs: number[] = [];
  for (let i = 0; i < REVERSE_BEATS.length; i++) {
    const { buf, fromCache } = await synthesizeUniformBaritoneWav(REVERSE_BEATS[i].spokenText);
    const rawPath = path.join(workDir, `vo_raw_${i}.wav`);
    await fs.writeFile(rawPath, buf);
    rawWavs.push(rawPath);
    rawDurs.push((await probeMedia(rawPath)).durationSec);
    updateJob(16 + Math.round(((i + 1) / REVERSE_BEATS.length) * 18), 'AI Studio Voice', `Voice beat ${i + 1}/${REVERSE_BEATS.length} ready (${rawDurs[i].toFixed(1)}s)`);
    if (!fromCache && i < REVERSE_BEATS.length - 1) await new Promise((r) => setTimeout(r, 250));
  }

  const beatPauseSec = 0.14;
  const endPauseSec = 0.50;
  const gapsTotal = beatPauseSec * (REVERSE_BEATS.length - 1) + endPauseSec;
  const rawSum = rawDurs.reduce((a, b) => a + b, 0);
  let tempo = 1.15;
  if (rawSum / tempo + gapsTotal > 48.0) tempo = Math.min(1.28, rawSum / (45.0 - gapsTotal));
  else if (rawSum / tempo + gapsTotal < 36.0) tempo = Math.max(0.98, rawSum / (39.0 - gapsTotal));

  const normWavs: string[] = [];
  const timings: Array<{ startSec: number; exactFrames: number; cutDurSec: number; beat: ReverseBeat }> = [];
  let frameCursor = 0;
  for (let i = 0; i < REVERSE_BEATS.length; i++) {
    const nw = path.join(workDir, `vo_norm_${i}.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawWavs[i], '-af', `atempo=${tempo.toFixed(3)}`, '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', nw]);
    const dur = (await probeMedia(nw)).durationSec;
    normWavs.push(nw);
    const desired = dur + (i === REVERSE_BEATS.length - 1 ? endPauseSec : beatPauseSec);
    const exactFrames = Math.max(30, Math.round(desired * FPS));
    timings.push({ startSec: frameCursor / FPS, exactFrames, cutDurSec: exactFrames / FPS, beat: REVERSE_BEATS[i] });
    frameCursor += exactFrames;
  }

  const totalDurSec = frameCursor / FPS;
  updateJob(40, 'SFX Audio Master', `Mastering ${totalDurSec.toFixed(1)}s PURE VOICE + AUTO FOLEY SFX (NO MUSIC, -14 LUFS, +100ms cover sync)...`);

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

  const mixFilter =
    '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=2[vsc][vmix];' +
    '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.95[sfx];' +
    '[sfx][vsc]sidechaincompress=threshold=0.030:ratio=2.0:attack=10:release=150[sfx_duck];' +
    '[vmix][sfx_duck]amix=inputs=2:duration=first:dropout_transition=1:normalize=0,alimiter=limit=0.96,adelay=100|100[outa]';

  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', voiceTrackWav, '-i', sfxTrackWav, '-filter_complex', mixFilter, '-map', '[outa]', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', rawMixedWav]);
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawMixedWav, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=7', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', finalAudioWav]);

  const safeSlug = `reverse-short-${job.id}`;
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
      updateJob(52 + Math.round((i / timings.length) * 38), 'Hybrid Render', `Rendering 1080p Beat ${i + 1}/${timings.length}: ${beat.mode3d ?? beat.scene}...`);
      const cutMp4 = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.mp4`);
      const page = await browser.newPage({ viewport: { width: SW, height: SH }, deviceScaleFactor: 1 });
      try {
        await page.setContent(
          buildBeatHtml({
            beat,
            imageUri: sceneUris[beat.scene],
            threeBundleCode,
            antonFontUri,
            grainUri,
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
            else reject(new Error(`Reverse beat ${i} encode failed (${code}): ${stderr.slice(-300)}`));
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
          const w = window as unknown as { __disposeGearbox3D?: () => void };
          if (w.__disposeGearbox3D) w.__disposeGearbox3D();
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
      routeEndpoint: '/api/render-reverse-short',
      status: 'completed',
      progress: 100,
      stage: 'Verified & Ready',
      completedSteps: ['hybrid_gta6_plus_3d_ready', 'gemini_thumbnail_attached', 'cute_puppy_cta_new_q', 'pure_sfx_mastered', 'final_mp4_verified'],
      nextStep: 'Completed',
      beatCount: REVERSE_BEATS.length,
      completedBeats: REVERSE_BEATS.map((_, i) => i),
      workDir,
      seoPack: REVERSE_SEO_PACK,
      videoUrl: `/outputs/${finalFilename}`,
      thumbnailUrl: `/outputs/${thumbFilename}`,
      downloadName: finalFilename,
      durationSec: probe.durationSec,
      updatedAt: new Date().toISOString(),
    }).catch(() => undefined);

    updateJob(100, 'Verified & Ready', `Rendered ${probe.durationSec.toFixed(1)}s 1080x1920 Hybrid GTA-6 + 3D Reverse Gear Short.`);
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
