import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { chromium, type Browser } from 'playwright';
import type { BulletproofSceneMode } from './bulletproof3dClient.ts';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import { assembleStereoPcmTrack, synthesizeUniformBaritoneWav } from './fakeGuruRenderer.ts';
import { probeMedia, runCmd } from './media.ts';
import { MAYANK_SHORTS_LOCKED_SPEC, MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { ProbeResult, ProductionJob } from './types.ts';

const SW = 1080;
const SH = 1920;
const FPS = 20;

export const BULLETPROOF_GLASS_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'Ek Patla Sheesha AK-47 Ki Goli Kaise Rok Leta Hai? 🤯 Bulletproof Glass Mystery! #Shorts',
    '7.62mm Bullet vs 5-Layer Bulletproof Glass! 3D Physics Explained #Shorts #MrMeerOfficial',
    'Sirf Sakht Sheesha Hota Toh Toot Jata — Asli Raaz Dekho! #Shorts #ScienceFacts',
  ],
  description:
    'Ek normal sheesha pathar lagte hi toot jata hai… toh phir ek patla sa bulletproof glass AK-47 ki 7.62mm goli ko aar-paar jane se kaise rok leta hai? 🤯🔬\n\nIs BehindIt-style 3D physics Short mein dekhiye:\n1️⃣ Outer Hard Tempered Glass: Tez aati goli ki nok ko takrate hi chapta (mushroom) kar deta hai.\n2️⃣ PVB & Flexible Polycarbonate Core: Rubber ki tarah stretch hokar goli ki saari 2,010 Joules energy poore sheet mein spiderweb ki tarah phaila kar khatam kar deta hai!\n3️⃣ Back Spall Shield: Pichli side par ek kharoch tak nahi aati!\n\n👇 COMMENT MEIN BATAYEIN: Agar ek hi jagah par lagatar 5 goliyan chalein toh kya bulletproof glass rok payega?\n🔔 Aise hi mind-blowing 3D engineering Shorts ke liye MR MEER OFFICIAL ko SUBSCRIBE karein!\n\n#BulletproofGlass #AK47 #3DPhysics #BehindIt #Shorts #MrMeerOfficial #ScienceUrdu #EngineeringFacts',
  tags: 'bulletproof glass kaise kaam karta hai, ak47 vs bulletproof glass urdu, bulletproof glass layers 3d animation, polycarbonate vs tempered glass, behind it style short, mr meer official, science facts roman urdu, 7.62mm vs armored glass, physics shorts',
  hashtags: ['#BulletproofGlass', '#AK47', '#3DPhysics', '#Shorts', '#MrMeerOfficial'],
  pinnedComment:
    '🔥 SAWAL AAPKE LIYE: Agar ek hi exact point par lagatar 5 AK-47 goliyan maari jayein, toh kya bulletproof glass unhein rok payega ya toot jayega? Apna jawab COMMENT mein likhein aur MR MEER OFFICIAL ko SUBSCRIBE karein! 👇💥',
};

interface CaptionChunk {
  text: string;
  startFrac: number;
  endFrac: number;
}

interface CalloutTagSpec {
  id: string;
  text: string;
  bg: string;
  fg: string;
  border?: string;
  leftPx: number;
  topPx: number;
  stem: 'down' | 'up';
  appearFrac: number;
}

interface BulletproofBeat {
  id: string;
  mode: BulletproofSceneMode;
  spokenText: string;
  hudKicker: string;
  hudHeadline: string;
  hudAccentColor: string;
  callouts: CalloutTagSpec[];
  sfxCues: Array<{ sfx: keyof typeof MAYANK_SHORTS_LOCKED_SPEC.sfxMap; offsetFrac: number; gain?: number }>;
  renderExtraHudHtml?: (tExprHint?: string) => string;
  extraScript?: string;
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
  if (chunks.length === 0) return [];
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

const BULLETPROOF_BEATS: BulletproofBeat[] = [
  {
    id: 'bp_01_hook_paradox',
    mode: 'hook',
    spokenText:
      'Ek normal sheesha chhote se pathar se hi chaknachoor ho jata hai... toh phir ek patla sa bulletproof glass AK-47 ki goli ko kaise rok leta hai?',
    hudKicker: 'ENGINEERING MYSTERY',
    hudHeadline: 'SHEESHA VS AK-47',
    hudAccentColor: '#EF4444',
    callouts: [
      { id: 'c0', text: 'AK-47 · 7.62MM TEST', bg: '#E11D48', fg: '#FFFFFF', leftPx: 110, topPx: 495, stem: 'down', appearFrac: 0.06 },
      { id: 'c1', text: 'NORMAL GLASS SHATTERS', bg: '#E2E8F0', fg: '#090B0E', leftPx: 240, topPx: 520, stem: 'down', appearFrac: 0.36 },
      { id: 'c2', text: '5-LAYER ARMORED GLASS', bg: '#00B8FF', fg: '#04121C', leftPx: 250, topPx: 515, stem: 'down', appearFrac: 0.66 },
      { id: 'c3', text: 'COPPER FMJ STOPPED', bg: '#FACC15', fg: '#090B0E', leftPx: 480, topPx: 1185, stem: 'up', appearFrac: 0.80 },
    ],
    sfxCues: [
      { sfx: 'whoosh', offsetFrac: 0.02, gain: 0.85 },
      { sfx: 'thud', offsetFrac: 0.095, gain: 1.0 },
      { sfx: 'riser', offsetFrac: 0.24, gain: 0.78 },
      { sfx: 'thud', offsetFrac: 0.45, gain: 0.96 },
      { sfx: 'pop', offsetFrac: 0.68, gain: 0.9 },
      { sfx: 'thud', offsetFrac: 0.80, gain: 0.96 },
    ],
    extraScript: `
      const c0 = document.getElementById('c0');
      const c1 = document.getElementById('c1');
      const c2 = document.getElementById('c2');
      const c3 = document.getElementById('c3');
      if (c0 && p > 0.33) c0.style.opacity = '0';
      if (c1 && (p <= 0.34 || p > 0.64)) c1.style.opacity = '0';
      if (c2 && p <= 0.65) c2.style.opacity = '0';
      if (c3 && p <= 0.76) c3.style.opacity = '0';
    `,
  },
  {
    id: 'bp_02_hard_myth',
    mode: 'myth',
    spokenText:
      'Kya yeh sirf ek bohot mota ya lohe jaisa sakht sheesha hota hai? Bilkul nahi! Agar sirf sakht hota, toh pehli hi goli par tukde-tukde ho jata.',
    hudKicker: 'COMMON MYTH BUSTED',
    hudHeadline: 'ONLY HARD = FAIL!',
    hudAccentColor: '#FACC15',
    callouts: [
      { id: 'm1', text: 'BRITTLE SINGLE SLAB', bg: '#E11D48', fg: '#FFFFFF', leftPx: 290, topPx: 515, stem: 'down', appearFrac: 0.12 },
      { id: 'm2', text: 'SANDWICH LAYERS!', bg: '#00B8FF', fg: '#04121C', leftPx: 300, topPx: 510, stem: 'down', appearFrac: 0.48 },
      { id: 'm3', text: 'GLASS + PLASTIC', bg: '#FFFFFF', fg: '#090B0E', leftPx: 540, topPx: 1210, stem: 'up', appearFrac: 0.68 },
    ],
    sfxCues: [
      { sfx: 'thud', offsetFrac: 0.16, gain: 0.9 },
      { sfx: 'whoosh', offsetFrac: 0.42, gain: 0.9 },
      { sfx: 'pop', offsetFrac: 0.54, gain: 0.9 },
      { sfx: 'click', offsetFrac: 0.72, gain: 0.9 },
    ],
    extraScript: `
      const m1 = document.getElementById('m1');
      const m2 = document.getElementById('m2');
      if (m1 && p > 0.42) m1.style.opacity = '0';
      if (m2 && p <= 0.44) m2.style.opacity = '0';
    `,
  },
  {
    id: 'bp_03_outer_tempered',
    mode: 'outer_impact',
    spokenText:
      'Asal raaz iski sandwich layers mein chhupa hai! Sabse bahar hoti hai sakht tempered glass ki layer — jo tez aati 7.62mm goli ki nok ko takrate hi chapta kar deti hai aur uski speed tod deti hai.',
    hudKicker: 'LAYER 01 · TEMPERED GLASS',
    hudHeadline: 'BULLET TIP FLATTENED',
    hudAccentColor: '#EF4444',
    callouts: [
      { id: 'o1', text: '1. HARD TEMPERED GLASS', bg: '#FFFFFF', fg: '#090B0E', leftPx: 430, topPx: 505, stem: 'down', appearFrac: 0.14 },
      { id: 'o2', text: 'TIP CRUSHED!', bg: '#E11D48', fg: '#FFFFFF', leftPx: 140, topPx: 1120, stem: 'up', appearFrac: 0.46 },
    ],
    sfxCues: [
      { sfx: 'whoosh', offsetFrac: 0.04, gain: 0.85 },
      { sfx: 'thud', offsetFrac: 0.36, gain: 1.0 },
      { sfx: 'click', offsetFrac: 0.50, gain: 0.92 },
      { sfx: 'tick', offsetFrac: 0.72, gain: 0.82 },
    ],
    renderExtraHudHtml: () => `
      <div class="telemetry-card" id="velCard" style="left:64px; right:64px; top:1280px;">
        <div class="tel-label">BULLET SPEED · 7.62x39MM</div>
        <div class="tel-val" id="velVal">715 M/S</div>
      </div>
    `,
    extraScript: `
      const vv = document.getElementById('velVal');
      if (vv) {
        if (p < 0.36) {
          vv.textContent = '715 M/S';
          vv.style.color = '#EF4444';
        } else {
          const drop = Math.min(1, (p - 0.36) / 0.55);
          const spd = Math.round(715 - drop * 490);
          vv.textContent = spd + ' M/S (-' + Math.round(drop * 68) + '%)';
          vv.style.color = '#FACC15';
        }
      }
    `,
  },
  {
    id: 'bp_04_polycarbonate_flex',
    mode: 'poly_flex',
    spokenText:
      'Iske theek peeche hota hai lachakdar polycarbonate aur PVB plastic! Jab outer glass mein spiderweb ki tarah dararein phailti hain, yeh flexible layer rubber ki tarah stretch hokar poore jhatke ki energy apne andar jazb kar leti hai.',
    hudKicker: 'LAYER 02 · ENERGY ABSORBER',
    hudHeadline: 'POLYCARBONATE FLEX',
    hudAccentColor: '#00B8FF',
    callouts: [
      { id: 'p1', text: 'SPIDERWEB DISPERSION', bg: '#FACC15', fg: '#090B0E', leftPx: 140, topPx: 500, stem: 'down', appearFrac: 0.20 },
      { id: 'p2', text: '2. POLYCARBONATE CORE', bg: '#00B8FF', fg: '#04121C', leftPx: 420, topPx: 1170, stem: 'up', appearFrac: 0.44 },
    ],
    sfxCues: [
      { sfx: 'riser', offsetFrac: 0.05, gain: 0.85 },
      { sfx: 'pop', offsetFrac: 0.22, gain: 0.9 },
      { sfx: 'thud', offsetFrac: 0.48, gain: 0.92 },
      { sfx: 'tick', offsetFrac: 0.72, gain: 0.85 },
    ],
    renderExtraHudHtml: () => `
      <div class="telemetry-card" style="left:64px; right:64px; top:1295px; border-color: rgba(0,184,255,0.6);">
        <div class="tel-label">ENERGY SPREAD ACROSS PANEL</div>
        <div class="tel-val" id="areaVal" style="color:#00B8FF;">1X POINT IMPACT</div>
      </div>
    `,
    extraScript: `
      const av = document.getElementById('areaVal');
      if (av) {
        const sp = Math.min(1, Math.max(0, (p - 0.18) / 0.65));
        const mult = (1 + sp * 9).toFixed(1);
        av.textContent = sp < 0.2 ? '1.0X POINT IMPACT' : mult + 'X WIDE ABSORPTION';
        av.style.color = sp < 0.2 ? '#EF4444' : '#00B8FF';
      }
    `,
  },
  {
    id: 'bp_05_zero_penetration',
    mode: 'stopped',
    spokenText:
      'Goli ki saari taaqat ek chhote point se poore sheeshe mein fail kar khatam ho jati hai — aur goli andar hi phans kar ruk jati hai, bina aar-paar nikle!',
    hudKicker: 'FINAL BALLISTIC RESULT',
    hudHeadline: 'ZERO PENETRATION',
    hudAccentColor: '#3BE07A',
    callouts: [
      { id: 's1', text: 'BULLET TRAPPED INSIDE', bg: '#FACC15', fg: '#090B0E', leftPx: 140, topPx: 525, stem: 'down', appearFrac: 0.16 },
      { id: 's2', text: 'BACK SHIELD: INTACT!', bg: '#3BE07A', fg: '#041C0F', leftPx: 460, topPx: 1175, stem: 'up', appearFrac: 0.56 },
    ],
    sfxCues: [
      { sfx: 'whoosh', offsetFrac: 0.04, gain: 0.85 },
      { sfx: 'pop', offsetFrac: 0.35, gain: 0.9 },
      { sfx: 'ding', offsetFrac: 0.64, gain: 0.95 },
    ],
    renderExtraHudHtml: () => `
      <div class="telemetry-card" style="left:64px; right:64px; top:1295px; border-color: rgba(59,224,122,0.65);">
        <div class="tel-label">REMAINING KINETIC ENERGY</div>
        <div class="tel-val" id="jouleVal" style="color:#3BE07A;">2,010 J → 0 J (STOPPED)</div>
      </div>
    `,
    extraScript: `
      const jv = document.getElementById('jouleVal');
      if (jv) {
        const jLeft = Math.max(0, Math.round(2010 * (1 - Math.min(1, p * 1.45))));
        jv.textContent = jLeft === 0 ? '0 JOULES · 100% STOPPED!' : jLeft + ' JOULES ABSORBING...';
        jv.style.color = jLeft === 0 ? '#3BE07A' : '#FACC15';
      }
    `,
  },
  {
    id: 'bp_06_multi_hit_cta',
    mode: 'loop_cta',
    spokenText:
      'Isi tarah sakhti aur lachak milkar jaan bachati hai! Aap batayein, kya ek hi jagah lagatar paanch goliyan chalein toh yeh ruk payega? Comment mein batayein aur channel subscribe karein!',
    hudKicker: 'NEXT QUESTION FOR YOU',
    hudHeadline: '5 SHOTS SAME SPOT?!',
    hudAccentColor: '#FACC15',
    callouts: [
      { id: 'l1', text: '5 HITS ON SAME SPOT?', bg: '#E11D48', fg: '#FFFFFF', leftPx: 180, topPx: 515, stem: 'down', appearFrac: 0.14 },
    ],
    sfxCues: [
      { sfx: 'pop', offsetFrac: 0.15, gain: 0.88 },
      { sfx: 'tick', offsetFrac: 0.42, gain: 0.82 },
      { sfx: 'ding', offsetFrac: 0.72, gain: 0.95 },
    ],
    renderExtraHudHtml: () => `
      <div class="cta-banner" id="ctaBanner" style="left:76px; right:76px; top:1195px;">
        <div class="cta-q">5 GOLIYAN EK HI POINT PAR — RUKEGI YA TOOT JAYEGI?</div>
        <div class="cta-sub">COMMENT YOUR ANSWER · SUBSCRIBE MR MEER OFFICIAL</div>
      </div>
    `,
    extraScript: `
      const cb = document.getElementById('ctaBanner');
      if (cb) {
        const sc = 0.85 + 0.15 * Math.min(1, p * 3.0);
        const pulse = 1 + Math.sin(t * 7.5) * 0.025;
        cb.style.opacity = String(Math.min(1, p * 3.2));
        cb.style.transform = 'scale(' + (sc * pulse).toFixed(3) + ')';
      }
    `,
  },
];

async function fileToDataUri(filePath: string, mime: string): Promise<string> {
  const buf = await fs.readFile(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

// Synthesize BehindIt Dark Engineering Tech Tension Bed (44.1kHz stereo WAV)
async function buildDarkTechTensionBed(totalSec: number, outWav: string): Promise<void> {
  const sampleRate = 44100;
  const channels = 2;
  const totalFrames = Math.max(sampleRate, Math.ceil(totalSec * sampleRate));
  const buf = Buffer.allocUnsafe(44 + totalFrames * channels * 2);

  // Dark investigative minor progression (D minor -> C -> Bb -> A)
  const chords = [
    [36.71, 73.42, 110.0, 174.61], // Dm sub + fifth + minor 3rd
    [32.70, 65.41, 98.0, 155.56],  // Cm / G
    [29.14, 58.27, 87.31, 146.83], // Bb / D
    [27.50, 55.0, 82.41, 130.81],  // A / C
  ];

  for (let i = 0; i < totalFrames; i++) {
    const t = i / sampleRate;
    const bar = Math.floor(t / 2.2) % 4;
    const c = chords[bar];

    // Deep sub bass pulse (130 BPM-style 8th pulse)
    const pulsePhase = (t * 2.2) % 1;
    const pulseEnv = 0.45 + 0.55 * Math.exp(-pulsePhase * 4.5);
    const subBass = Math.sin(2 * Math.PI * c[0] * t) * 0.34 * pulseEnv +
      Math.sin(2 * Math.PI * c[1] * t) * 0.16 * pulseEnv;

    // Subtle hi-tech precision sonar ping on 16ths
    const stepPhase = (t * 4.4) % 1;
    const pingEnv = Math.exp(-stepPhase * 11.0);
    const pingFreq = (Math.floor(t * 4.4) % 2 === 0 ? c[3] : c[2]) * 4.0;
    const ping = Math.sin(2 * Math.PI * pingFreq * t) * 0.08 * pingEnv;

    // Warm dark pad
    const padL = Math.sin(2 * Math.PI * c[2] * t) * 0.12 + Math.sin(2 * Math.PI * c[3] * t) * 0.08;
    const padR = Math.sin(2 * Math.PI * (c[2] + 0.35) * t) * 0.12 + Math.sin(2 * Math.PI * (c[3] - 0.35) * t) * 0.08;

    const fadeIn = t < 0.3 ? t / 0.3 : 1;
    const fadeOut = totalSec - t < 1.2 ? Math.max(0, (totalSec - t) / 1.2) : 1;
    const env = fadeIn * fadeOut * 0.72;

    const l = Math.max(-1, Math.min(1, (subBass + ping + padL) * env));
    const r = Math.max(-1, Math.min(1, (subBass + ping + padR) * env));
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

function buildBeatSceneHtml(params: {
  beat: BulletproofBeat;
  threeBundleCode: string;
  antonFontUri: string;
  serifBoldUri: string;
  grainUri: string;
  zoomScale: number;
  renderWidth: number;
  renderHeight: number;
}): string {
  const { beat, threeBundleCode, antonFontUri, serifBoldUri, grainUri, zoomScale, renderWidth, renderHeight } = params;
  const chunks = buildCaptionChunks(beat.spokenText);

  const calloutsHtml = beat.callouts
    .map(
      (c) => `
      <div class="callout-tag" id="${c.id}" style="left:${c.leftPx}px; top:${c.topPx}px; background:${c.bg}; color:${c.fg}; border:2px solid ${c.border || 'rgba(255,255,255,0.2)'};">
        ${escapeHtml(c.text)}
        <div class="stem-${c.stem}" style="border-${c.stem === 'down' ? 'top' : 'bottom'}-color:${c.bg};"></div>
      </div>`
    )
    .join('');

  return `<!doctype html><html><head><style>
    @font-face {
      font-family: 'BehindAnton';
      src: url('${antonFontUri}') format('truetype');
      font-weight: 400;
    }
    @font-face {
      font-family: 'BehindSans';
      src: url('${serifBoldUri}') format('truetype');
      font-weight: 700;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { zoom: ${zoomScale}; }
    html, body {
      width: ${SW}px; height: ${SH}px; overflow: hidden;
      background: #090B0E;
      font-family: 'BehindAnton', Impact, 'Arial Black', sans-serif;
      color: #FFFFFF;
    }
    .studio-bg {
      position: absolute; inset: 0;
      background:
        radial-gradient(ellipse at 50% 44%, #222836 0%, #12161E 54%, #07090D 100%);
    }
    .blueprint-grid {
      position: absolute; inset: 0; pointer-events: none;
      background-image:
        linear-gradient(rgba(148,163,184,0.06) 1px, transparent 1px),
        linear-gradient(90deg, rgba(148,163,184,0.06) 1px, transparent 1px);
      background-size: 72px 72px;
      mask-image: radial-gradient(circle at 50% 46%, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.12) 72%, transparent 96%);
      -webkit-mask-image: radial-gradient(circle at 50% 46%, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.12) 72%, transparent 96%);
    }
    .grain-layer {
      position: absolute; inset: 0; pointer-events: none; z-index: 60;
      background: url('${grainUri}') repeat;
      background-size: 540px 540px;
      opacity: 0.07;
    }
    .vignette {
      position: absolute; inset: 0; pointer-events: none; z-index: 55;
      background:
        linear-gradient(180deg, rgba(5,7,11,0.78) 0%, rgba(5,7,11,0) 24%, rgba(5,7,11,0) 70%, rgba(5,7,11,0.88) 100%);
    }
    #threeCanvas {
      position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; z-index: 15;
    }
    .hud-header {
      position: absolute; top: 96px; left: 64px; right: 64px; z-index: 40;
      pointer-events: none;
    }
    .hud-kicker {
      display: inline-block;
      font-family: 'Inter', 'Arial Black', sans-serif; font-weight: 800;
      font-size: 24px; letter-spacing: 3.5px; color: #94A3B8;
      margin-bottom: 10px;
    }
    .hud-headline {
      font-family: 'BehindAnton', sans-serif;
      font-size: 94px; line-height: 0.94; letter-spacing: 1.5px;
      text-shadow: 0 10px 28px rgba(0,0,0,0.88);
    }
    .callout-tag {
      position: absolute; z-index: 42;
      padding: 12px 24px; border-radius: 8px;
      font-family: 'Inter', 'Arial Black', sans-serif; font-weight: 900;
      font-size: 28px; letter-spacing: 1.2px; text-transform: uppercase;
      box-shadow: 0 16px 36px rgba(0,0,0,0.78);
      white-space: nowrap;
      transform-origin: center center;
    }
    .stem-down {
      position: absolute; left: 50%; bottom: -13px; transform: translateX(-50%);
      width: 0; height: 0;
      border-left: 13px solid transparent; border-right: 13px solid transparent;
      border-top: 14px solid #fff;
    }
    .stem-up {
      position: absolute; left: 50%; top: -13px; transform: translateX(-50%);
      width: 0; height: 0;
      border-left: 13px solid transparent; border-right: 13px solid transparent;
      border-bottom: 14px solid #fff;
    }
    .telemetry-card {
      position: absolute; z-index: 44;
      background: rgba(12, 16, 24, 0.88);
      border: 2.5px solid rgba(250, 204, 21, 0.55);
      border-radius: 14px; padding: 14px 28px;
      text-align: center;
      box-shadow: 0 18px 40px rgba(0,0,0,0.72);
    }
    .tel-label {
      font-family: 'Inter', sans-serif; font-weight: 700;
      font-size: 22px; letter-spacing: 2.5px; color: #94A3B8;
    }
    .tel-val {
      font-family: 'BehindAnton', sans-serif;
      font-size: 54px; letter-spacing: 1.5px; margin-top: 2px;
    }
    .cta-banner {
      position: absolute; z-index: 46;
      background: linear-gradient(180deg, #161C28 0%, #0D1119 100%);
      border: 3px solid #FACC15; border-radius: 18px;
      padding: 20px 28px; text-align: center;
      box-shadow: 0 22px 50px rgba(0,0,0,0.82);
    }
    .cta-q { font-size: 36px; line-height: 1.15; color: #FFFFFF; letter-spacing: 0.8px; }
    .cta-sub {
      font-family: 'Inter', sans-serif; font-weight: 800;
      font-size: 22px; letter-spacing: 2px; color: #FACC15; margin-top: 8px;
    }
    /* Crisp Spoken Subtitles (Zero Opaque Black Box) */
    .caption-dock {
      position: absolute; left: 54px; right: 54px; bottom: 202px; z-index: 75;
      text-align: center; pointer-events: none;
    }
    .caption-line {
      display: inline-block; max-width: 960px;
      font-family: 'Inter', 'Arial Black', sans-serif; font-weight: 900;
      font-size: 52px; line-height: 1.24; color: #FFFFFF;
      -webkit-text-stroke: 8px rgba(6, 9, 14, 0.94);
      paint-order: stroke fill;
      text-shadow: 0 8px 24px rgba(0,0,0,0.96);
    }
    .caption-word { display: inline-block; margin: 0 9px; }
    .caption-active {
      color: #FACC15;
      transform: scale(1.06);
      text-shadow: 0 0 26px rgba(250,204,21,0.55), 0 8px 24px rgba(0,0,0,0.98);
    }
  </style></head><body>
    <div class="studio-bg"></div>
    <div class="blueprint-grid"></div>
    <canvas id="threeCanvas" width="${renderWidth}" height="${renderHeight}"></canvas>
    <div class="vignette"></div>
    <div class="grain-layer"></div>

    <div class="hud-header" id="hudHeader">
      <div class="hud-kicker">${escapeHtml(beat.hudKicker)}</div>
      <div class="hud-headline" style="color:${beat.hudAccentColor};">${escapeHtml(beat.hudHeadline)}</div>
    </div>

    ${calloutsHtml}
    ${beat.renderExtraHudHtml ? beat.renderExtraHudHtml() : ''}

    <div class="caption-dock">
      <div class="caption-line" id="captionLine"></div>
    </div>

    <script>${threeBundleCode}</script>
    <script>
      if (window.__initBulletproof3D) {
        window.__initBulletproof3D(${JSON.stringify(beat.mode)}, ${renderWidth}, ${renderHeight});
      }
      const __easeOutBack = (x) => {
        const t = Math.max(0, Math.min(1, x));
        const c1 = 1.65, c3 = c1 + 1;
        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
      };
      const __chunks = ${JSON.stringify(chunks)};
      const __callouts = ${JSON.stringify(beat.callouts)};

      window.__setFrameTime = (t, dur) => {
        const p = Math.min(0.999, Math.max(0, t / Math.max(0.4, dur)));
        if (window.__renderBulletproofFrame) {
          window.__renderBulletproofFrame(t, dur);
        }

        // Header entry
        const hdr = document.getElementById('hudHeader');
        if (hdr) {
          const hp = Math.min(1, t / 0.35);
          hdr.style.opacity = String(hp);
          hdr.style.transform = 'translateY(' + ((1 - hp) * 24).toFixed(1) + 'px)';
        }

        // Callout tags bounce-in
        for (const c of __callouts) {
          const el = document.getElementById(c.id);
          if (!el) continue;
          const local = (p - c.appearFrac) / 0.08;
          if (local <= 0) {
            el.style.opacity = '0';
          } else {
            const sc = __easeOutBack(Math.min(1, local));
            el.style.opacity = String(Math.min(1, local * 4.5));
            el.style.transform = 'scale(' + (0.65 + sc * 0.35).toFixed(3) + ')';
          }
        }

        // Synced word-highlighted caption
        const cap = document.getElementById('captionLine');
        if (cap && __chunks.length > 0) {
          let active = __chunks[__chunks.length - 1];
          for (const ch of __chunks) {
            if (p >= ch.startFrac && p <= ch.endFrac) { active = ch; break; }
          }
          const words = active.text.split(' ');
          const lp = Math.max(0, Math.min(1, (p - active.startFrac) / Math.max(0.01, active.endFrac - active.startFrac)));
          const focusIdx = Math.min(words.length - 1, Math.floor(lp * words.length));
          cap.innerHTML = words
            .map((w, idx) => '<span class="caption-word ' + (idx === focusIdx ? 'caption-active' : '') + '">' + w + '</span>')
            .join(' ');
        }

        ${beat.extraScript || ''}
      };
    </script>
  </body></html>`;
}

function buildThumbnailHtml(params: {
  threeBundleCode: string;
  antonFontUri: string;
  grainUri: string;
  zoomScale: number;
  renderWidth: number;
  renderHeight: number;
}): string {
  return `<!doctype html><html><head><style>
    @font-face {
      font-family: 'BehindAnton';
      src: url('${params.antonFontUri}') format('truetype');
      font-weight: 400;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { zoom: ${params.zoomScale}; }
    html, body {
      width: 1080px; height: 1920px; overflow: hidden;
      background: #080A0F; font-family: 'BehindAnton', Impact, sans-serif; color: #FFFFFF;
    }
    .bg {
      position: absolute; inset: 0;
      background: radial-gradient(circle at 50% 48%, #222938 0%, #10141D 58%, #06080C 100%);
    }
    #threeCanvas { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; z-index: 15; }
    .grain {
      position: absolute; inset: 0; z-index: 40; pointer-events: none;
      background: url('${params.grainUri}') repeat; background-size: 540px 540px;
      opacity: 0.08;
    }
    .vig {
      position: absolute; inset: 0; z-index: 30; pointer-events: none;
      background: linear-gradient(180deg, rgba(6,8,12,0.88) 0%, rgba(6,8,12,0.12) 28%, rgba(6,8,12,0.10) 70%, rgba(6,8,12,0.92) 100%);
    }
    .hdr { position: absolute; top: 88px; left: 62px; right: 62px; z-index: 50; }
    .kicker {
      display: inline-block; background: #E11D48; color: #FFFFFF;
      font-family: 'Inter', 'Arial Black', sans-serif; font-weight: 900;
      font-size: 32px; letter-spacing: 3px; padding: 10px 24px; border-radius: 10px;
      margin-bottom: 16px;
    }
    .h1 { font-size: 112px; line-height: 0.94; text-shadow: 0 12px 30px rgba(0,0,0,0.9); }
    .h2 { font-size: 122px; line-height: 0.94; color: #00B8FF; text-shadow: 0 12px 34px rgba(0,184,255,0.4); }
    .bot {
      position: absolute; left: 72px; right: 72px; bottom: 96px; z-index: 50;
      background: rgba(12,16,24,0.92); border: 3px solid #FACC15; border-radius: 18px;
      padding: 20px 28px; text-align: center;
    }
    .bot-main { font-size: 46px; color: #FACC15; letter-spacing: 1.5px; }
    .bot-sub { font-family: 'Inter', sans-serif; font-weight: 800; font-size: 26px; color: #E2E8F0; letter-spacing: 2px; margin-top: 4px; }
  </style></head><body>
    <div class="bg"></div>
    <canvas id="threeCanvas" width="${params.renderWidth}" height="${params.renderHeight}"></canvas>
    <div class="vig"></div>
    <div class="grain"></div>
    <div class="hdr">
      <div class="kicker">AK-47 (7.62MM) VS GLASS</div>
      <div class="h1">KAISE RUKTI</div>
      <div class="h2">HAI GOLI?!</div>
    </div>
    <div class="bot">
      <div class="bot-main">POLYCARBONATE · 3D PHYSICS</div>
      <div class="bot-sub">MR MEER OFFICIAL · BEHIND THE TECH</div>
    </div>
    <script>${params.threeBundleCode}</script>
  </body></html>`;
}

export async function produceBulletproofGlassShort(params: {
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

  updateJob(6, '3D Engine', 'Bundling offline Three.js 3D ballistics & glass layers diorama...');
  const built = await esbuild.build({
    entryPoints: [path.resolve(process.cwd(), 'server', 'bulletproof3dClient.ts')],
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
    platform: 'browser',
    target: 'es2022',
  });
  const threeBundleCode = built.outputFiles[0].text;

  const assetsRoot = path.resolve(process.cwd(), MAYANK_SHORTS_LOCKED_SPEC.assetsRoot);
  const [grainUri, antonFontUri, serifBoldUri] = await Promise.all([
    fileToDataUri(path.join(assetsRoot, 'textures', 'grain.png'), 'image/png'),
    fileToDataUri(path.join(assetsRoot, 'fonts', 'Anton-Regular.ttf'), 'font/ttf'),
    fileToDataUri(path.join(assetsRoot, 'fonts', 'NotoSerif-Bold.ttf'), 'font/ttf'),
  ]);

  // Normalize Mayank SFX WAVs cleanly
  const sfxWavMap: Record<string, string> = {};
  for (const [key, fname] of Object.entries(MAYANK_SHORTS_LOCKED_SPEC.sfxMap)) {
    const srcPath = path.join(assetsRoot, 'sfx', fname);
    const normPath = path.join(workDir, `sfx_${key}.wav`);
    await runCmd('ffmpeg', [
      '-y', '-threads', '2', '-i', srcPath,
      '-af', 'volume=0.92,afade=t=in:st=0:d=0.01',
      '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', normPath,
    ]);
    sfxWavMap[key] = normPath;
  }

  updateJob(16, 'AI Studio Voice', `Synthesizing ${BULLETPROOF_BEATS.length} AI Studio Gemini TTS narration beats...`);
  const rawWavs: string[] = [];
  const rawDurs: number[] = [];

  for (let i = 0; i < BULLETPROOF_BEATS.length; i++) {
    const { buf, fromCache } = await synthesizeUniformBaritoneWav(BULLETPROOF_BEATS[i].spokenText);
    const rawPath = path.join(workDir, `vo_raw_${i}.wav`);
    await fs.writeFile(rawPath, buf);
    rawWavs.push(rawPath);
    rawDurs.push((await probeMedia(rawPath)).durationSec);
    updateJob(16 + Math.round(((i + 1) / BULLETPROOF_BEATS.length) * 18), 'AI Studio Voice', `Voice beat ${i + 1}/${BULLETPROOF_BEATS.length} ready (${rawDurs[i].toFixed(1)}s)`);
    if (!fromCache && i < BULLETPROOF_BEATS.length - 1) {
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  // Pace cleanly to tight viral Shorts range (~45–48 seconds)
  const beatPauseSec = 0.16;
  const endPauseSec = 0.42;
  const gapsTotal = beatPauseSec * (BULLETPROOF_BEATS.length - 1) + endPauseSec;
  const rawSum = rawDurs.reduce((a, b) => a + b, 0);
  let tempo = 1.22;
  if (rawSum / tempo + gapsTotal > 48.0) tempo = Math.min(1.28, rawSum / (47.0 - gapsTotal));
  else if (rawSum / tempo + gapsTotal < 38.0) tempo = Math.max(0.98, rawSum / (41.0 - gapsTotal));

  const normWavs: string[] = [];
  const timings: Array<{ startSec: number; exactFrames: number; cutDurSec: number; beat: BulletproofBeat }> = [];
  let frameCursor = 0;

  for (let i = 0; i < BULLETPROOF_BEATS.length; i++) {
    const nw = path.join(workDir, `vo_norm_${i}.wav`);
    if (Math.abs(tempo - 1.0) > 0.015) {
      await runCmd('ffmpeg', ['-y', '-threads', '2', '-i', rawWavs[i], '-af', `atempo=${tempo.toFixed(3)}`, '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', nw]);
    } else {
      await fs.copyFile(rawWavs[i], nw);
    }
    const dur = (await probeMedia(nw)).durationSec;
    normWavs.push(nw);

    const isLast = i === BULLETPROOF_BEATS.length - 1;
    const desiredSegDur = dur + (isLast ? endPauseSec : beatPauseSec);
    const exactFrames = Math.max(30, Math.round(desiredSegDur * FPS));
    const startSec = frameCursor / FPS;
    timings.push({ startSec, exactFrames, cutDurSec: exactFrames / FPS, beat: BULLETPROOF_BEATS[i] });
    frameCursor += exactFrames;
  }

  const totalDurSec = frameCursor / FPS;
  updateJob(40, 'Audio Master', `Mastering ${totalDurSec.toFixed(1)}s dark tech-tension underscore + SFX (-14 LUFS)...`);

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
  const musicWav = path.join(workDir, 'music_dark_tech.wav');
  const rawMixedWav = path.join(workDir, 'raw_mixed.wav');
  const finalAudioWav = path.join(workDir, 'final_lufs14.wav');

  await assembleStereoPcmTrack(voiceInputs, totalDurSec, voiceTrackWav);
  await assembleStereoPcmTrack(sfxInputs, totalDurSec, sfxTrackWav);
  await buildDarkTechTensionBed(totalDurSec, musicWav);

  const behindItDuckFilter =
    '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.84[mus];' +
    '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=3[vsc1][vsc2][vmix];' +
    '[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.72[sfx];' +
    '[mus][vsc1]sidechaincompress=threshold=0.032:ratio=1.75:attack=18:release=260[mus_duck];' +
    '[sfx][vsc2]sidechaincompress=threshold=0.025:ratio=3.0:attack=12:release=180[sfx_duck];' +
    '[mus_duck][vmix][sfx_duck]amix=inputs=3:duration=first:dropout_transition=1:normalize=0,alimiter=limit=0.96[outa]';

  await runCmd('ffmpeg', [
    '-y', '-threads', '2',
    '-i', musicWav, '-i', voiceTrackWav, '-i', sfxTrackWav,
    '-filter_complex', behindItDuckFilter,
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

  const browser: Browser = await chromium.launch({
    executablePath: '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--renderer-process-limit=1',
      '--js-flags=--max-old-space-size=256',
    ],
  });

  try {
    updateJob(48, '3D Cover Art', 'Rendering razor-sharp 1080x1920 3D Shooter + Bulletproof Cover Thumbnail...');
    const thumbPage = await browser.newPage({ viewport: { width: SW, height: SH }, deviceScaleFactor: 1 });
    try {
      const thumbHtml = buildThumbnailHtml({
        threeBundleCode,
        antonFontUri,
        grainUri,
        zoomScale: 1.0,
        renderWidth: 648,
        renderHeight: 1152,
      });
      await thumbPage.setContent(thumbHtml, { waitUntil: 'load' });
      await thumbPage.evaluate(async () => {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        const w = window as unknown as {
          __initBulletproof3D?: (mode: string, width: number, height: number) => void;
          __renderBulletproofFrame?: (t: number, d: number) => void;
        };
        if (w.__initBulletproof3D) w.__initBulletproof3D('thumb', 648, 1152);
        if (w.__renderBulletproofFrame) w.__renderBulletproofFrame(0.5, 1.0);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      });
      await thumbPage.screenshot({ path: thumbOutPath, type: 'jpeg', quality: 94 });
      const thumbStat = await fs.stat(thumbOutPath);
      if (thumbStat.size < 30000) {
        throw new Error(`Thumbnail looks blank (${thumbStat.size} bytes)`);
      }
      await thumbPage.evaluate(() => {
        const w = window as unknown as { __disposeBulletproof3D?: () => void };
        if (w.__disposeBulletproof3D) w.__disposeBulletproof3D();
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
      updateJob(52 + Math.round((i / timings.length) * 38), '3D Motion Render', `Rendering razor-sharp 1080p Beat ${i + 1}/${timings.length}: ${beat.hudHeadline}...`);

      const sceneHtml = buildBeatSceneHtml({
        beat,
        threeBundleCode,
        antonFontUri,
        serifBoldUri,
        grainUri,
        zoomScale: 1.0,
        renderWidth: 540,
        renderHeight: 960,
      });

      const cutMp4 = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.mp4`);
      const page = await browser.newPage({ viewport: { width: SW, height: SH }, deviceScaleFactor: 1 });
      try {
        await page.setContent(sceneHtml, { waitUntil: 'load' });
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
            else reject(new Error(`Bulletproof 3D beat ${i} encode failed (${code}): ${stderr.slice(-400)}`));
          });

          (async () => {
            try {
              for (let f = 0; f < exactFrames; f++) {
                const tSec = f / FPS;
                await page.evaluate(
                  ({ t, d }) => {
                    const w = window as unknown as { __setFrameTime?: (t: number, d: number) => void };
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
        await page.evaluate(() => {
          const w = window as unknown as { __disposeBulletproof3D?: () => void };
          if (w.__disposeBulletproof3D) w.__disposeBulletproof3D();
        }).catch(() => {});
        const cutProbe = await probeMedia(cutMp4);
        if (cutProbe.durationSec <= 0.5) {
          throw new Error(`Cut ${i} missing moov/duration (${JSON.stringify(cutProbe)})`);
        }
      } finally {
        await page.close().catch(() => {});
      }
      cutFiles.push(cutMp4);
    }

    updateJob(93, 'Final Mux', 'Muxing 1080x1920 30fps H.264 + AAC -14 LUFS + attached_pic Cover...');
    const concatList = path.join(workDir, 'concat.txt');
    await fs.writeFile(concatList, cutFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');

    const vidOnlyPath = path.join(workDir, 'video_only.mp4');
    await runCmd('ffmpeg', [
      '-y', '-f', 'concat', '-safe', '0', '-i', concatList,
      '-i', finalAudioWav,
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k',
      '-shortest', '-movflags', '+faststart',
      vidOnlyPath,
    ], 120000);

    // Attach portrait cover thumbnail cleanly as hidden attached_pic metadata stream (never baked onto playback tail)
    await runCmd('ffmpeg', [
      '-y',
      '-i', vidOnlyPath,
      '-i', thumbOutPath,
      '-map', '0:v:0', '-map', '0:a:0', '-map', '1:v:0',
      '-c:v:0', 'copy', '-c:a:0', 'copy', '-c:v:1', 'mjpeg',
      '-disposition:v:1', 'attached_pic',
      '-movflags', '+faststart',
      finalOutPath,
    ], 120000);

    const probe = await probeMedia(finalOutPath);
    if (probe.videoCodec !== 'h264' || probe.audioCodec !== 'aac' || probe.width !== 1080 || probe.height !== 1920) {
      throw new Error(`Bulletproof Short FFprobe check failed: ${JSON.stringify(probe)}`);
    }

    await saveProjectCheckpoint({
      jobId: job.id,
      topic: job.title,
      categoryName: job.categoryName,
      format: '9:16',
      targetDurationLabel: `${probe.durationSec.toFixed(0)} seconds`,
      routeEndpoint: '/api/render-bulletproof-glass-short',
      status: 'completed',
      progress: 100,
      stage: 'Verified & Ready',
      completedSteps: ['3d_bundle_ready', 'ai_studio_voice_ready', 'audio_mastered', 'thumbnail_attached', 'final_mp4_verified'],
      nextStep: 'Completed',
      beatCount: BULLETPROOF_BEATS.length,
      completedBeats: BULLETPROOF_BEATS.map((_, i) => i),
      workDir,
      seoPack: BULLETPROOF_GLASS_SEO_PACK,
      videoUrl: `/outputs/${finalFilename}`,
      thumbnailUrl: `/outputs/${thumbFilename}`,
      downloadName: finalFilename,
      durationSec: probe.durationSec,
      updatedAt: new Date().toISOString(),
    });

    updateJob(100, 'Verified & Ready', `Rendered ${probe.durationSec.toFixed(1)}s 1080x1920 3D BehindIt-Style Short + Cover Art.`);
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
