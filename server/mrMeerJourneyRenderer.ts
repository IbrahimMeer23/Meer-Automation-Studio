import { spawn } from 'node:child_process';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import { assembleStereoPcmTrack, synthesizeUniformBaritoneWav } from './fakeGuruRenderer.ts';
import { probeMedia, runCmd } from './media.ts';
import { MAYANK_SHORTS_LOCKED_SPEC, MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { ProbeResult, ProductionJob } from './types.ts';

const SW = 1080;
const SH = 1920;
const FPS = 30;

export const MR_MEER_JOURNEY_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'Main Hoon Mr Meer — Ek Chhote Creator Ka Bada Sapna! ❤️ #Shorts #MrMeerOfficial',
    'Maa-Baap Ke Chehre Par Khushi Lana Hai ✨ Mera Naya Safar! #Shorts #Motivation',
    'Chhote Kadam, Bade Sapno Ki Shuruaat ❤️ Support Kar Do Dosto! #Shorts #MeerAutomation',
  ],
  description:
    'Hello dosto! ❤️\nMain hoon Mr Meer, aur aaj ek naye safar ki shuruaat kar raha hoon.\n\nHar insaan ki zindagi mein kuch sapne hote hain — kuch apne liye, kuch apne maa-baap ke liye. Shayad aapka ek chhota sa support, mere ek bade sapne ki shuruaat ban jaye!\n\n👇 Comments mein zaroor batayein ke aap kis tarah ki videos dekhna chahte hain!\n🔔 YouTube par SUBSCRIBE aur Instagram par FOLLOW zaroor karein!\n\nShukriya! ❤️\n\n#MrMeer #MrMeerOfficial #MeerAutomation #CreatorJourney #Shorts #MotivationUrdu #SmallCreator #Support',
  tags: 'mr meer official, meer automation, small creator journey, chhota creator motivation urdu, maa baap sapne shorts, youtube shorts motivation roman urdu, dream big work hard shorts, support small creators',
  hashtags: ['#MrMeer', '#MeerAutomation', '#Shorts', '#CreatorJourney', '#DreamBig'],
  pinnedComment:
    '❤️ Dosto, comments mein zaroor batayein ke aap mere channel par kis tarah ki videos dekhna chahte hain! Aapka har ek comment aur subscribe mere liye bahut mayne rakhta hai. Shukriya! 🙌✨',
};

interface CaptionChunk {
  text: string;
  startFrac: number;
  endFrac: number;
}

interface JourneyBeat {
  id: string;
  spokenText: string;
  brollFile: string;
  useLightLeak: boolean;
  blurSigma: number;
  gradeBrightness: number;
  gradeSaturation: number;
  sfxCues: Array<{ sfx: keyof typeof MAYANK_SHORTS_LOCKED_SPEC.sfxMap; offsetFrac: number; gain?: number }>;
  renderForegroundHtml: (ctx: {
    cutoutUris: Record<string, string>;
    captionChunks: CaptionChunk[];
    baseCss: string;
    captionHtml: string;
    driverScript: string;
  }) => string;
}

async function fileToDataUri(filePath: string, mime: string): Promise<string> {
  const buf = await fs.readFile(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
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
    const endFrac = idx === chunks.length - 1 ? 0.98 : Math.min(0.98, cursor + share * 0.96);
    cursor = endFrac;
    return { text: chunk, startFrac, endFrac };
  });
}

function buildSharedForegroundCss(fontUris: { anton: string; serifBold: string }): string {
  return `
    @font-face {
      font-family: 'PremiereDisplay';
      src: url('${fontUris.anton}') format('truetype');
      font-weight: 400;
    }
    @font-face {
      font-family: 'PremiereSerif';
      src: url('${fontUris.serifBold}') format('truetype');
      font-weight: 700;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${SW}px;
      height: ${SH}px;
      overflow: hidden;
      background: transparent;
      font-family: 'Inter', 'Helvetica Neue', Arial, sans-serif;
    }
    .fg-stage {
      position: absolute;
      inset: 0;
      overflow: hidden;
    }
    .cutout {
      position: absolute;
      display: block;
      transform-origin: center center;
      will-change: transform, opacity;
    }
    .shadow-deep {
      filter: drop-shadow(0 28px 34px rgba(0, 0, 0, 0.72)) drop-shadow(0 6px 14px rgba(0, 0, 0, 0.55));
    }
    .shadow-warm {
      filter: drop-shadow(0 0 38px rgba(251, 191, 36, 0.38)) drop-shadow(0 26px 34px rgba(0, 0, 0, 0.72));
    }
    .shadow-pink {
      filter: drop-shadow(0 0 34px rgba(236, 72, 153, 0.45)) drop-shadow(0 24px 32px rgba(0, 0, 0, 0.72));
    }
    .shadow-red {
      filter: drop-shadow(0 0 34px rgba(239, 68, 68, 0.45)) drop-shadow(0 24px 32px rgba(0, 0, 0, 0.72));
    }
    .caption-dock {
      position: absolute;
      left: 56px;
      right: 56px;
      bottom: 205px;
      z-index: 80;
      display: flex;
      justify-content: center;
      align-items: center;
      text-align: center;
      pointer-events: none;
      min-height: 150px;
    }
    .caption-line {
      display: inline-block;
      max-width: 960px;
      font-family: 'Inter', 'Arial Black', sans-serif;
      font-weight: 900;
      font-size: 56px;
      line-height: 1.24;
      letter-spacing: -0.3px;
      color: #FFFFFF;
      -webkit-text-stroke: 8px rgba(6, 9, 16, 0.92);
      paint-order: stroke fill;
      text-shadow: 0 8px 28px rgba(0, 0, 0, 0.96), 0 3px 8px rgba(0, 0, 0, 0.98);
    }
    .caption-word {
      display: inline-block;
      margin: 0 6px;
      transition: none;
    }
    .caption-active {
      color: #FFD166;
      transform: scale(1.07);
      text-shadow: 0 0 28px rgba(255, 209, 102, 0.55), 0 8px 26px rgba(0, 0, 0, 0.98);
    }
    /* Subtle Premiere optical exposure pulse on cut boundaries (transparent screen-ready layer) */
    .cut-flash {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 95;
      background: radial-gradient(circle at 50% 42%, rgba(255, 224, 150, 0.65) 0%, rgba(255, 190, 95, 0.25) 55%, rgba(0,0,0,0) 100%);
      opacity: 0;
    }
  `;
}

function buildForegroundDriver(chunks: CaptionChunk[]): string {
  return `
    const __easeOutExpo = (x) => {
      const t = Math.max(0, Math.min(1, x));
      return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    };
    const __easeOutBack = (x) => {
      const t = Math.max(0, Math.min(1, x));
      const c1 = 1.65, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    };
    const __easeInOutCubic = (x) => {
      const t = Math.max(0, Math.min(1, x));
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    };
    const __chunks = ${JSON.stringify(chunks)};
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
      el.innerHTML = words
        .map((w, i) => '<span class="caption-word ' + (i === focusIdx ? 'caption-active' : '') + '">' + w + '</span>')
        .join('');
    };
    window.__updateFlash = (t, dur) => {
      const fl = document.getElementById('cutFlash');
      if (!fl) return;
      let op = 0;
      if (t < 0.22) op = (1 - t / 0.22) * 0.42;
      else if (dur - t < 0.16) op = (1 - (dur - t) / 0.16) * 0.28;
      fl.style.opacity = op.toFixed(3);
    };
  `;
}

const JOURNEY_BEATS: JourneyBeat[] = [
  {
    id: '01_intro_mr_meer',
    spokenText: 'Hello dosto! Main hoon Mr Meer, aur aaj ek naye safar ki shuruaat kar raha hoon.',
    brollFile: 'b1_studio_camera.mp4',
    useLightLeak: true,
    blurSigma: 2.2,
    gradeBrightness: -0.08,
    gradeSaturation: 1.18,
    sfxCues: [
      { sfx: 'whoosh', offsetFrac: 0.03, gain: 0.85 },
      { sfx: 'riser', offsetFrac: 0.35, gain: 0.72 },
      { sfx: 'ding', offsetFrac: 0.72, gain: 0.85 },
    ],
    renderForegroundHtml: ({ cutoutUris, captionHtml, baseCss, driverScript }) => `<!doctype html><html><head><style>
      ${baseCss}
      .portrait-mask {
        -webkit-mask-image: linear-gradient(to bottom, rgba(0,0,0,1) 82%, rgba(0,0,0,0) 100%);
        mask-image: linear-gradient(to bottom, rgba(0,0,0,1) 82%, rgba(0,0,0,0) 100%);
      }
      .aura-glow {
        position: absolute;
        left: 110px;
        top: 520px;
        width: 860px;
        height: 860px;
        border-radius: 999px;
        background: radial-gradient(circle, rgba(251, 191, 36, 0.26) 0%, rgba(251, 191, 36, 0.08) 45%, transparent 72%);
        filter: blur(20px);
        pointer-events: none;
      }
    </style></head><body>
      <div class="fg-stage">
        <div class="aura-glow" id="auraGlow"></div>
        <img src="${cutoutUris.logo_meer_automation}" class="cutout shadow-warm" id="logo"
          style="left: 240px; top: 150px; width: 600px;" />
        <img src="${cutoutUris.mr_meer_portrait}" class="cutout shadow-deep portrait-mask" id="portrait"
          style="left: 170px; top: 585px; width: 700px;" />
        <img src="${cutoutUris.prop_red_heart}" class="cutout shadow-red" id="heart"
          style="right: 88px; top: 530px; width: 178px;" />
      </div>
      ${captionHtml}
      <div class="cut-flash" id="cutFlash"></div>
      <script>
        ${driverScript}
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(0.5, dur);
          const logoP = __easeOutBack(Math.min(1, t / 0.55));
          const portP = __easeOutExpo(Math.min(1, Math.max(0, (t - 0.14) / 0.72)));
          const hrtP = __easeOutBack(Math.min(1, Math.max(0, (t - 0.45) / 0.48)));
          const beat = Math.pow(Math.max(0, Math.sin(t * 4.2)), 6);

          document.getElementById('logo').style.opacity = String(Math.min(1, logoP * 1.4));
          document.getElementById('logo').style.transform =
            'translateY(' + ((1 - logoP) * -80 + Math.sin(t * 1.6) * 7).toFixed(1) + 'px) scale(' + (0.76 + logoP * 0.24).toFixed(3) + ')';

          document.getElementById('portrait').style.opacity = String(portP);
          document.getElementById('portrait').style.transform =
            'translateY(' + ((1 - portP) * 140).toFixed(1) + 'px) scale(' + (1.0 + p * 0.055).toFixed(4) + ')';

          document.getElementById('heart').style.opacity = String(Math.min(1, hrtP * 1.4));
          document.getElementById('heart').style.transform =
            'translateY(' + (Math.cos(t * 2.1) * 10).toFixed(1) + 'px) rotate(' + (Math.sin(t * 1.8) * 7).toFixed(1) + 'deg) scale(' + (0.65 + hrtP * 0.35 + beat * 0.12).toFixed(3) + ')';

          document.getElementById('auraGlow').style.opacity = (0.65 + 0.35 * Math.sin(t * 2.2)).toFixed(2);
        };
      </script>
    </body></html>`,
  },

  {
    id: '02_parents_dreams',
    spokenText:
      'Har insaan ki zindagi mein kuch sapne hote hain. Kuch apne liye, kuch apne maa-baap ke liye. Khwahish hoti hai ke ek din itna kaabil ban sakein ke apne parents ke chehre par fakhar aur khushi la sakein. Mera bhi ek aisa hi sapna hai.',
    brollFile: 'b2_golden_sunset.mp4',
    useLightLeak: true,
    blurSigma: 2.8,
    gradeBrightness: -0.09,
    gradeSaturation: 1.24,
    sfxCues: [
      { sfx: 'paper', offsetFrac: 0.05, gain: 0.85 },
      { sfx: 'whoosh', offsetFrac: 0.28, gain: 0.80 },
      { sfx: 'ding', offsetFrac: 0.72, gain: 0.88 },
    ],
    renderForegroundHtml: ({ cutoutUris, captionHtml, baseCss, driverScript }) => `<!doctype html><html><head><style>
      ${baseCss}
      .sunset-halo {
        position: absolute;
        left: 110px;
        top: 660px;
        width: 860px;
        height: 680px;
        border-radius: 999px;
        background: radial-gradient(circle, rgba(251, 146, 60, 0.34) 0%, rgba(250, 204, 21, 0.12) 48%, transparent 74%);
        filter: blur(26px);
        pointer-events: none;
      }
    </style></head><body>
      <div class="fg-stage">
        <div class="sunset-halo" id="halo"></div>
        <img src="${cutoutUris.scene_hilltop_creator}" class="cutout shadow-deep" id="hilltop"
          style="left: 56px; top: 175px; width: 525px;" />
        <img src="${cutoutUris.note_mere_sapne}" class="cutout shadow-deep" id="noteSapne"
          style="right: 54px; top: 340px; width: 395px;" />
        <img src="${cutoutUris.scene_parents_sunset}" class="cutout shadow-warm" id="parents"
          style="left: 160px; top: 725px; width: 760px;" />
      </div>
      ${captionHtml}
      <div class="cut-flash" id="cutFlash"></div>
      <script>
        ${driverScript}
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(0.5, dur);
          const hillP = __easeOutExpo(Math.min(1, t / 0.7));
          const noteP = __easeOutBack(Math.min(1, Math.max(0, (t - 0.55) / 0.65)));
          const parStart = dur * 0.20;
          const parP = __easeOutExpo(Math.min(1, Math.max(0, (t - parStart) / 0.95)));

          // Subtle depth pull on top row when parents become emotional focus
          const depthFocus = p > 0.28 ? Math.max(0.84, 1 - (p - 0.28) * 0.24) : 1;

          document.getElementById('hilltop').style.opacity = String(hillP * (0.85 + depthFocus * 0.15));
          document.getElementById('hilltop').style.transform =
            'translate(' + ((1 - hillP) * -90).toFixed(1) + 'px,' + (Math.sin(t * 1.1) * 8).toFixed(1) + 'px) rotate(' + (-2 + Math.sin(t * 0.8) * 1.2).toFixed(2) + 'deg) scale(' + depthFocus.toFixed(3) + ')';

          document.getElementById('noteSapne').style.opacity = String(Math.min(1, noteP * 1.3));
          document.getElementById('noteSapne').style.transform =
            'translate(' + ((1 - noteP) * 90).toFixed(1) + 'px,' + (Math.cos(t * 1.3) * 8).toFixed(1) + 'px) rotate(' + (5.5 + Math.sin(t * 1.1) * 1.5).toFixed(2) + 'deg) scale(' + (0.72 + noteP * 0.28).toFixed(3) + ')';

          const parScale = 0.86 + parP * 0.14 + Math.max(0, p - 0.25) * 0.08;
          document.getElementById('parents').style.opacity = String(parP);
          document.getElementById('parents').style.transform =
            'translateY(' + ((1 - parP) * 120 + Math.sin(t * 0.95) * 7).toFixed(1) + 'px) scale(' + parScale.toFixed(4) + ')';

          document.getElementById('halo').style.opacity = (parP * (0.75 + 0.25 * Math.sin(t * 1.8))).toFixed(2);
        };
      </script>
    </body></html>`,
  },

  {
    id: '03_chhota_creator',
    spokenText:
      'Main jaanta hoon ke abhi main ek chhota creator hoon. Na mere paas koi badi audience hai, na koi badi pehchaan. Lekin mere paas kuch kar dikhane ka jazba zaroor hai.',
    brollFile: 'b3_city_night.mp4',
    useLightLeak: false,
    blurSigma: 1.8,
    gradeBrightness: -0.09,
    gradeSaturation: 1.15,
    sfxCues: [
      { sfx: 'thud', offsetFrac: 0.05, gain: 0.82 },
      { sfx: 'paper', offsetFrac: 0.32, gain: 0.78 },
      { sfx: 'riser', offsetFrac: 0.56, gain: 0.88 },
      { sfx: 'whoosh', offsetFrac: 0.85, gain: 0.72 },
    ],
    renderForegroundHtml: ({ cutoutUris, captionHtml, baseCss, driverScript }) => `<!doctype html><html><head><style>
      ${baseCss}
      .silver-sheen {
        position: absolute;
        left: 110px;
        top: 495px;
        width: 480px;
        height: 480px;
        border-radius: 999px;
        background: radial-gradient(circle, rgba(226, 232, 240, 0.25) 0%, transparent 70%);
        filter: blur(22px);
        pointer-events: none;
      }
    </style></head><body>
      <div class="fg-stage">
        <div class="silver-sheen" id="silverSheen"></div>
        <img src="${cutoutUris.tag_chhota_creator}" class="cutout shadow-warm" id="tagChhota"
          style="left: 140px; top: 185px; width: 650px;" />
        <img src="${cutoutUris.prop_silver_play_button}" class="cutout shadow-deep" id="playBtn"
          style="left: 64px; top: 530px; width: 515px;" />
        <img src="${cutoutUris.scene_summit_flag}" class="cutout shadow-warm" id="summit"
          style="right: 54px; top: 870px; width: 590px;" />
      </div>
      ${captionHtml}
      <div class="cut-flash" id="cutFlash"></div>
      <script>
        ${driverScript}
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(0.5, dur);
          const tagP = __easeOutBack(Math.min(1, t / 0.52));
          const playP = __easeOutExpo(Math.min(1, Math.max(0, (t - 0.35) / 0.75)));
          const sumStart = dur * 0.48;
          const sumP = __easeOutBack(Math.min(1, Math.max(0, (t - sumStart) / 0.68)));

          document.getElementById('tagChhota').style.opacity = String(Math.min(1, tagP * 1.4));
          document.getElementById('tagChhota').style.transform =
            'translateX(' + ((1 - tagP) * -100).toFixed(1) + 'px) rotate(' + (-2.5 + Math.sin(t * 1.2) * 1).toFixed(2) + 'deg) scale(' + (0.78 + tagP * 0.22).toFixed(3) + ')';

          document.getElementById('playBtn').style.opacity = String(playP);
          document.getElementById('playBtn').style.transform =
            'translateY(' + ((1 - playP) * 90 + Math.sin(t * 1.5) * 10).toFixed(1) + 'px) rotate(' + (-3.5 + Math.sin(t * 0.9) * 1.8).toFixed(2) + 'deg) scale(' + (0.84 + playP * 0.16).toFixed(3) + ')';

          document.getElementById('summit').style.opacity = String(Math.min(1, sumP * 1.3));
          document.getElementById('summit').style.transform =
            'translate(' + ((1 - sumP) * 80).toFixed(1) + 'px,' + ((1 - sumP) * 100 + Math.cos(t * 1.4) * 8).toFixed(1) + 'px) scale(' + (0.75 + sumP * 0.25 + Math.max(0, p - 0.55) * 0.08).toFixed(3) + ')';

          document.getElementById('silverSheen').style.opacity = (playP * (0.55 + 0.45 * Math.sin(t * 2.4))).toFixed(2);
        };
      </script>
    </body></html>`,
  },

  {
    id: '04_mehnat_aur_sapne',
    spokenText: 'Main chahta hoon ke ek din apni mehnat se apne sapne poore kar sakoon.',
    brollFile: 'b4_hard_work.mp4',
    useLightLeak: true,
    blurSigma: 2.0,
    gradeBrightness: -0.08,
    gradeSaturation: 1.22,
    sfxCues: [
      { sfx: 'thud', offsetFrac: 0.05, gain: 0.92 },
      { sfx: 'paper', offsetFrac: 0.36, gain: 0.85 },
      { sfx: 'ding', offsetFrac: 0.78, gain: 0.90 },
    ],
    renderForegroundHtml: ({ cutoutUris, captionHtml, baseCss, driverScript }) => `<!doctype html><html><head><style>
      ${baseCss}
      .epic-glow {
        position: absolute;
        left: 140px;
        top: 220px;
        width: 800px;
        height: 450px;
        border-radius: 999px;
        background: radial-gradient(circle, rgba(239, 68, 68, 0.34) 0%, rgba(250, 204, 21, 0.14) 55%, transparent 75%);
        filter: blur(28px);
        pointer-events: none;
      }
    </style></head><body>
      <div class="fg-stage">
        <div class="epic-glow" id="epicGlow"></div>
        <img src="${cutoutUris.tag_dream_big}" class="cutout shadow-red" id="dreamBig"
          style="left: 165px; top: 270px; width: 750px;" />
        <img src="${cutoutUris.note_chhote_kadam}" class="cutout shadow-warm" id="chhoteKadam"
          style="left: 170px; top: 825px; width: 740px;" />
      </div>
      ${captionHtml}
      <div class="cut-flash" id="cutFlash"></div>
      <script>
        ${driverScript}
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(0.5, dur);
          const dbP = __easeOutBack(Math.min(1, t / 0.45));
          const ckP = __easeOutBack(Math.min(1, Math.max(0, (t - dur * 0.26) / 0.56)));
          // Micro impact recoil when Dream Big slams in
          const shake = t < 0.38 ? Math.sin(t * 52) * 8 * (1 - t / 0.38) : 0;

          document.getElementById('dreamBig').style.opacity = String(Math.min(1, dbP * 1.4));
          document.getElementById('dreamBig').style.transform =
            'translate(' + shake.toFixed(1) + 'px,' + (Math.sin(t * 2.0) * 7).toFixed(1) + 'px) rotate(' + (-2 + Math.sin(t * 1.3) * 1.1).toFixed(2) + 'deg) scale(' + (1.28 - dbP * 0.28 + p * 0.05).toFixed(3) + ')';

          document.getElementById('chhoteKadam').style.opacity = String(Math.min(1, ckP * 1.3));
          document.getElementById('chhoteKadam').style.transform =
            'translateY(' + ((1 - ckP) * 130 + Math.cos(t * 1.7) * 7).toFixed(1) + 'px) rotate(' + (2.0 + Math.cos(t * 1.1) * 1.0).toFixed(2) + 'deg) scale(' + (0.82 + ckP * 0.18).toFixed(3) + ')';

          document.getElementById('epicGlow').style.opacity = (0.7 + 0.3 * Math.sin(t * 3)).toFixed(2);
        };
      </script>
    </body></html>`,
  },

  {
    id: '05_support_follow_subscribe',
    spokenText:
      'Isliye aaj aapse sirf ek chhoti si request hai: agar aap meri is journey ka hissa banna chahte hain, toh mere is Instagram page ko follow karein aur YouTube par subscribe zaroor karein.',
    brollFile: 'b5_social_studio.mp4',
    useLightLeak: false,
    blurSigma: 3.0,
    gradeBrightness: -0.10,
    gradeSaturation: 1.16,
    sfxCues: [
      { sfx: 'paper', offsetFrac: 0.05, gain: 0.85 },
      { sfx: 'pop', offsetFrac: 0.38, gain: 0.90 },
      { sfx: 'click', offsetFrac: 0.65, gain: 0.92 },
      { sfx: 'ding', offsetFrac: 0.82, gain: 0.88 },
    ],
    renderForegroundHtml: ({ cutoutUris, captionHtml, baseCss, driverScript }) => `<!doctype html><html><head><style>
      ${baseCss}
    </style></head><body>
      <div class="fg-stage">
        <img src="${cutoutUris.note_support_kar_do}" class="cutout shadow-deep" id="supportNote"
          style="left: 72px; top: 175px; width: 410px;" />
        <img src="${cutoutUris.tag_checklist}" class="cutout shadow-warm" id="checklist"
          style="right: 68px; top: 185px; width: 445px;" />
        <img src="${cutoutUris.badge_instagram_follow}" class="cutout shadow-pink" id="igBadge"
          style="left: 72px; top: 645px; width: 455px;" />
        <img src="${cutoutUris.badge_youtube_icon}" class="cutout shadow-red" id="ytIcon"
          style="right: 118px; top: 625px; width: 325px;" />
        <img src="${cutoutUris.badge_subscribe_bell}" class="cutout shadow-red" id="subBell"
          style="right: 84px; top: 880px; width: 430px;" />
      </div>
      ${captionHtml}
      <div class="cut-flash" id="cutFlash"></div>
      <script>
        ${driverScript}
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(0.5, dur);
          const nP = __easeOutBack(Math.min(1, t / 0.50));
          const cP = __easeOutBack(Math.min(1, Math.max(0, (t - 0.32) / 0.52)));
          const igP = __easeOutBack(Math.min(1, Math.max(0, (t - dur * 0.34) / 0.55)));
          const ytP = __easeOutBack(Math.min(1, Math.max(0, (t - dur * 0.58) / 0.55)));

          // Spotlight boost aligned with spoken words
          const igBoost = p >= 0.42 && p <= 0.68 ? Math.sin(((p - 0.42) / 0.26) * Math.PI) * 0.14 : 0;
          const ytBoost = p >= 0.64 ? Math.sin(Math.min(1, (p - 0.64) / 0.30) * Math.PI) * 0.14 : 0;
          const bellRing = p >= 0.68 ? Math.sin(t * 24) * 7.5 * Math.max(0, 1 - (p - 0.68) * 2.2) : 0;

          document.getElementById('supportNote').style.opacity = String(Math.min(1, nP * 1.4));
          document.getElementById('supportNote').style.transform =
            'translateY(' + ((1 - nP) * -80 + Math.sin(t * 1.6) * 7).toFixed(1) + 'px) rotate(' + (-4 + Math.sin(t * 1.1) * 1.5).toFixed(2) + 'deg) scale(' + (0.76 + nP * 0.24).toFixed(3) + ')';

          document.getElementById('checklist').style.opacity = String(Math.min(1, cP * 1.4));
          document.getElementById('checklist').style.transform =
            'translateX(' + ((1 - cP) * 90).toFixed(1) + 'px) rotate(' + (3.5 + Math.cos(t * 1.2) * 1.2).toFixed(2) + 'deg) scale(' + (0.76 + cP * 0.24).toFixed(3) + ')';

          document.getElementById('igBadge').style.opacity = String(Math.min(1, igP * 1.4));
          document.getElementById('igBadge').style.transform =
            'translateY(' + ((1 - igP) * 90 + Math.sin(t * 2.0) * 8).toFixed(1) + 'px) rotate(-3deg) scale(' + (0.7 + igP * 0.3 + igBoost).toFixed(3) + ')';

          document.getElementById('ytIcon').style.opacity = String(Math.min(1, ytP * 1.4));
          document.getElementById('ytIcon').style.transform =
            'translateY(' + ((1 - ytP) * 80 + Math.cos(t * 2.1) * 8).toFixed(1) + 'px) rotate(4deg) scale(' + (0.7 + ytP * 0.3 + ytBoost).toFixed(3) + ')';

          document.getElementById('subBell').style.opacity = String(Math.min(1, ytP * 1.4));
          document.getElementById('subBell').style.transform =
            'translateY(' + ((1 - ytP) * 100 + Math.sin(t * 2.2) * 6).toFixed(1) + 'px) rotate(' + (-2 + bellRing).toFixed(2) + 'deg) scale(' + (0.72 + ytP * 0.28 + ytBoost).toFixed(3) + ')';
        };
      </script>
    </body></html>`,
  },

  {
    id: '06_comment_shukriya_outro',
    spokenText:
      'Aur comments mein batayein ke aap kis tarah ki videos dekhna chahte hain. Shayad aapka ek chhota sa support, mere ek bade sapne ki shuruaat ban jaye. Shukriya!',
    brollFile: 'b6_clouds.mp4',
    useLightLeak: true,
    blurSigma: 1.5,
    gradeBrightness: -0.07,
    gradeSaturation: 1.20,
    sfxCues: [
      { sfx: 'whoosh', offsetFrac: 0.04, gain: 0.80 },
      { sfx: 'pop', offsetFrac: 0.22, gain: 0.85 },
      { sfx: 'paper', offsetFrac: 0.46, gain: 0.82 },
      { sfx: 'ding', offsetFrac: 0.78, gain: 0.94 },
    ],
    renderForegroundHtml: ({ cutoutUris, captionHtml, baseCss, driverScript }) => `<!doctype html><html><head><style>
      ${baseCss}
      .warm-aura {
        position: absolute;
        left: 70px;
        top: 520px;
        width: 580px;
        height: 580px;
        border-radius: 999px;
        background: radial-gradient(circle, rgba(251, 191, 36, 0.26) 0%, rgba(251, 146, 60, 0.08) 52%, transparent 72%);
        filter: blur(24px);
        pointer-events: none;
      }
    </style></head><body>
      <div class="fg-stage">
        <div class="warm-aura" id="warmAura"></div>
        <img src="${cutoutUris.tag_aapka_support}" class="cutout shadow-warm" id="aapkaSupport"
          style="left: 72px; top: 155px; width: 535px;" />
        <img src="${cutoutUris.prop_praying_boy}" class="cutout shadow-deep" id="prayingBoy"
          style="left: 62px; top: 615px; width: 495px;" />
        <img src="${cutoutUris.bubble_videos_question}" class="cutout shadow-deep" id="qBubble"
          style="right: 52px; top: 430px; width: 470px;" />
        <img src="${cutoutUris.tag_thanks_support}" class="cutout shadow-warm" id="thanksSupport"
          style="right: 64px; top: 965px; width: 525px;" />
        <img src="${cutoutUris.prop_red_heart}" class="cutout shadow-red" id="endHeart"
          style="right: 88px; top: 165px; width: 205px;" />
      </div>
      ${captionHtml}
      <div class="cut-flash" id="cutFlash"></div>
      <script>
        ${driverScript}
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(0.5, dur);
          const boyP = __easeOutExpo(Math.min(1, t / 0.65));
          const qP = __easeOutBack(Math.min(1, Math.max(0, (t - 0.35) / 0.58)));
          const supP = __easeOutBack(Math.min(1, Math.max(0, (t - dur * 0.38) / 0.60)));
          const thxP = __easeOutBack(Math.min(1, Math.max(0, (t - dur * 0.64) / 0.56)));
          const pulse = Math.pow(Math.max(0, Math.sin(t * 4.5)), 6);

          document.getElementById('prayingBoy').style.opacity = String(boyP);
          document.getElementById('prayingBoy').style.transform =
            'translateY(' + ((1 - boyP) * 90 + Math.sin(t * 1.4) * 7).toFixed(1) + 'px) scale(' + (0.94 + boyP * 0.06).toFixed(3) + ')';

          // Question bubble prominent early, settles gently when final gratitude enters
          const qFade = p > 0.72 ? Math.max(0.58, 1 - (p - 0.72) * 1.4) : 1;
          document.getElementById('qBubble').style.opacity = String(Math.min(1, qP * 1.3) * qFade);
          document.getElementById('qBubble').style.transform =
            'translateX(' + ((1 - qP) * 70).toFixed(1) + 'px) translateY(' + (Math.cos(t * 1.8) * 8).toFixed(1) + 'px) scale(' + (0.72 + qP * 0.28).toFixed(3) + ')';

          document.getElementById('aapkaSupport').style.opacity = String(Math.min(1, supP * 1.3));
          document.getElementById('aapkaSupport').style.transform =
            'translateY(' + ((1 - supP) * -75 + Math.sin(t * 1.5) * 6).toFixed(1) + 'px) rotate(-2.5deg) scale(' + (0.76 + supP * 0.24).toFixed(3) + ')';

          document.getElementById('thanksSupport').style.opacity = String(Math.min(1, thxP * 1.4));
          document.getElementById('thanksSupport').style.transform =
            'translateY(' + ((1 - thxP) * 85 + Math.sin(t * 1.9) * 6).toFixed(1) + 'px) rotate(2deg) scale(' + (0.72 + thxP * 0.28).toFixed(3) + ')';

          const hrtAlpha = Math.max(thxP, qP * 0.85);
          document.getElementById('endHeart').style.opacity = String(Math.min(1, hrtAlpha * 1.3));
          document.getElementById('endHeart').style.transform =
            'translateY(' + (Math.cos(t * 2.1) * 9).toFixed(1) + 'px) rotate(' + (Math.sin(t * 1.5) * 8).toFixed(1) + 'deg) scale(' + (0.85 + pulse * 0.16).toFixed(3) + ')';

          document.getElementById('warmAura').style.opacity = (boyP * (0.7 + 0.3 * Math.sin(t * 2))).toFixed(2);
        };
      </script>
    </body></html>`,
  },
];

// Rich emotional cinematic piano + warm string pad + heartfelt climax percussion
async function buildEmotionalJourneyMusicWav(params: {
  totalSec: number;
  climaxStartSec: number;
  outWav: string;
}): Promise<void> {
  const { totalSec, climaxStartSec, outWav } = params;
  const sampleRate = 44100;
  const channels = 2;
  const totalFrames = Math.max(sampleRate, Math.ceil(totalSec * sampleRate));
  const buf = Buffer.allocUnsafe(44 + totalFrames * channels * 2);

  // Warm inspiring progression: Cmaj9 -> G/B -> Am9 -> Fmaj9 (classic cinema documentary emotion)
  const chords = [
    { bass: 65.41, pad: [130.81, 196.0, 246.94, 293.66], arp: [261.63, 329.63, 392.0, 523.25] }, // Cmaj9
    { bass: 61.74, pad: [123.47, 196.0, 246.94, 293.66], arp: [246.94, 293.66, 392.0, 493.88] }, // G/B
    { bass: 55.00, pad: [110.00, 164.81, 220.0, 246.94], arp: [220.00, 261.63, 329.63, 440.00] }, // Am9
    { bass: 43.65, pad: [174.61, 220.00, 261.63, 329.63], arp: [174.61, 220.00, 261.63, 349.23] }, // Fmaj7
  ];

  const bpm = 82;
  const beatLen = 60 / bpm;
  const barLen = beatLen * 4;

  for (let i = 0; i < totalFrames; i++) {
    const t = i / sampleRate;
    const barIdx = Math.floor(t / barLen) % chords.length;
    const barPos = (t % barLen) / barLen;
    const ch = chords[barIdx];

    // Smooth crossfade energy ramp into inspiring climax (Beats 4-6)
    const climaxMix =
      t <= climaxStartSec - 1.0
        ? 0
        : t >= climaxStartSec + 1.5
        ? 1
        : (t - (climaxStartSec - 1.0)) / 2.5;
    const cSmooth = climaxMix * climaxMix * (3 - 2 * climaxMix);

    // 1. Felt Piano eighth-note expressive arpeggio with rich warm harmonics
    const eighthLen = beatLen * 0.5;
    const eighthIdx = Math.floor(t / eighthLen);
    const noteT = t % eighthLen;
    const arpFreq = ch.arp[eighthIdx % 4];
    const hammerAttack = Math.min(1, noteT / 0.012);
    const stringDecay = Math.exp(-noteT * 2.5);
    const piano =
      hammerAttack *
      stringDecay *
      (Math.sin(2 * Math.PI * arpFreq * t) * 0.24 +
        Math.sin(2 * Math.PI * arpFreq * 2 * t) * 0.055 * Math.exp(-noteT * 6.0) +
        Math.sin(2 * Math.PI * (arpFreq * 0.5) * t) * 0.11);

    // Subtle secondary octave melody shimmer during climax
    const highBell =
      cSmooth > 0.05 && eighthIdx % 2 === 0
        ? hammerAttack *
          Math.exp(-noteT * 3.2) *
          Math.sin(2 * Math.PI * (arpFreq * 2) * t) *
          0.085 *
          cSmooth
        : 0;

    // 2. Warm Cinema String/Cello Swell + Sub Bass anchor
    const swellEnv = 0.52 + 0.48 * Math.sin(Math.PI * barPos);
    const subBass = Math.sin(2 * Math.PI * ch.bass * t) * (0.20 + 0.12 * cSmooth) * (0.7 + 0.3 * swellEnv);
    const stringsL =
      (Math.sin(2 * Math.PI * ch.pad[0] * t) * 0.15 +
        Math.sin(2 * Math.PI * ch.pad[1] * t) * 0.12 +
        Math.sin(2 * Math.PI * ch.pad[2] * t) * (0.08 + 0.05 * cSmooth)) *
      swellEnv;
    const stringsR =
      (Math.sin(2 * Math.PI * (ch.pad[0] + 0.35) * t) * 0.15 +
        Math.sin(2 * Math.PI * ch.pad[2] * t) * 0.12 +
        Math.sin(2 * Math.PI * ch.pad[3] * t) * (0.08 + 0.06 * cSmooth)) *
      swellEnv;

    // 3. Soft Cinematic Heartbeat Kick in climax
    const beatIdx = Math.floor(t / beatLen);
    const beatPos = (t % beatLen) / beatLen;
    let softKick = 0;
    if (cSmooth > 0.15 && beatIdx % 2 === 0 && beatPos < 0.28) {
      const kFreq = 48 + 56 * Math.exp(-beatPos * 24);
      softKick = Math.sin(2 * Math.PI * kFreq * (beatPos * beatLen)) * 0.24 * Math.exp(-beatPos * 12) * cSmooth;
    }

    const fadeIn = t < 0.45 ? t / 0.45 : 1;
    const fadeOut = totalSec - t < 1.8 ? Math.max(0, (totalSec - t) / 1.8) : 1;
    const master = fadeIn * fadeOut * 0.94;

    const l = Math.max(-1, Math.min(1, (piano * 0.85 + highBell * 0.65 + subBass + stringsL + softKick) * master));
    const r = Math.max(-1, Math.min(1, (piano * 0.72 + highBell * 0.92 + subBass + stringsR + softKick) * master));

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

async function preparePremiereBrollClip(params: {
  srcVideo: string;
  lightLeakVideo: string;
  grainPng: string;
  durationSec: number;
  exactFrames: number;
  blurSigma: number;
  gradeBrightness: number;
  gradeSaturation: number;
  useLightLeak: boolean;
  outPath: string;
}): Promise<void> {
  const {
    srcVideo,
    lightLeakVideo,
    grainPng,
    durationSec,
    exactFrames,
    blurSigma,
    gradeBrightness,
    gradeSaturation,
    useLightLeak,
    outPath,
  } = params;

  const scaleCrop = `scale=${SW}:${SH}:force_original_aspect_ratio=increase,crop=${SW}:${SH},setsar=1,fps=${FPS}`;
  const grade = `gblur=sigma=${blurSigma.toFixed(1)},eq=contrast=1.10:saturation=${gradeSaturation.toFixed(2)}:brightness=${gradeBrightness.toFixed(2)},vignette=PI/4.6`;

  if (useLightLeak && fsSync.existsSync(lightLeakVideo)) {
    const fc =
      `[0:v]${scaleCrop},${grade},trim=duration=${durationSec.toFixed(3)},setpts=PTS-STARTPTS[base];` +
      `[1:v]${scaleCrop},trim=duration=${durationSec.toFixed(3)},setpts=PTS-STARTPTS[leak];` +
      `[2:v]scale=${SW}:${SH},format=rgba,colorchannelmixer=aa=0.14[gr];` +
      `[base][leak]blend=all_mode=screen:all_opacity=0.34[lit];` +
      `[lit][gr]overlay=0:0,format=yuv420p`;

    await runCmd('ffmpeg', [
      '-y', '-threads', '2',
      '-stream_loop', '-1', '-i', srcVideo,
      '-stream_loop', '-1', '-i', lightLeakVideo,
      '-loop', '1', '-i', grainPng,
      '-filter_complex', fc,
      '-frames:v', String(exactFrames),
      '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18',
      '-video_track_timescale', '30000',
      ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
      outPath,
    ], 120000);
  } else {
    const fc =
      `[0:v]${scaleCrop},${grade},trim=duration=${durationSec.toFixed(3)},setpts=PTS-STARTPTS[base];` +
      `[1:v]scale=${SW}:${SH},format=rgba,colorchannelmixer=aa=0.14[gr];` +
      `[base][gr]overlay=0:0,format=yuv420p`;

    await runCmd('ffmpeg', [
      '-y', '-threads', '2',
      '-stream_loop', '-1', '-i', srcVideo,
      '-loop', '1', '-i', grainPng,
      '-filter_complex', fc,
      '-frames:v', String(exactFrames),
      '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18',
      '-video_track_timescale', '30000',
      ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
      outPath,
    ], 120000);
  }
}

export async function produceMrMeerJourneyShort(params: {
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

  const journeyAssets = path.resolve(process.cwd(), 'server', 'assets', 'mrmeer_journey');
  const cutoutsDir = path.join(journeyAssets, 'cutouts');
  const brollDir = path.join(journeyAssets, 'broll');
  const mayankAssets = path.resolve(process.cwd(), MAYANK_SHORTS_LOCKED_SPEC.assetsRoot);

  const browser: Browser = await chromium.launch({
    executablePath: '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });

  try {
    updateJob(6, 'Loading Cutouts & Cinema Media', 'Loading all 20 custom cutouts, cinema fonts, grain & real B-roll...');
    const cutoutFiles = (await fs.readdir(cutoutsDir)).filter((f) => f.endsWith('.png'));
    const cutoutUris: Record<string, string> = {};
    for (const f of cutoutFiles) {
      const key = f.replace(/\.png$/i, '');
      cutoutUris[key] = await fileToDataUri(path.join(cutoutsDir, f), 'image/png');
    }

    const [antonFontUri, serifBoldFontUri, sunsetPhotoUri] = await Promise.all([
      fileToDataUri(path.join(mayankAssets, 'fonts', 'Anton-Regular.ttf'), 'font/ttf'),
      fileToDataUri(path.join(mayankAssets, 'fonts', 'NotoSerif-Bold.ttf'), 'font/ttf'),
      fileToDataUri(path.join(brollDir, 'p2_golden_horizon.jpg'), 'image/jpeg'),
    ]);

    const sfxWavMap: Record<string, string> = {};
    for (const [key, fname] of Object.entries(MAYANK_SHORTS_LOCKED_SPEC.sfxMap)) {
      const srcPath = path.join(mayankAssets, 'sfx', fname);
      const normPath = path.join(workDir, `sfx_${key}.wav`);
      await runCmd('ffmpeg', [
        '-y', '-threads', '2', '-i', srcPath,
        '-af', 'volume=0.82,afade=t=in:st=0:d=0.01',
        '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', normPath,
      ]);
      sfxWavMap[key] = normPath;
    }

    updateJob(14, 'Voiceover Synthesis', `Recording ${JOURNEY_BEATS.length} emotional Roman Urdu voice beats...`);
    const rawWavs: string[] = [];
    const rawDurs: number[] = [];

    for (let i = 0; i < JOURNEY_BEATS.length; i++) {
      const { buf, fromCache } = await synthesizeUniformBaritoneWav(JOURNEY_BEATS[i].spokenText);
      const rawPath = path.join(workDir, `vo_raw_${i}.wav`);
      await fs.writeFile(rawPath, buf);
      rawWavs.push(rawPath);
      rawDurs.push((await probeMedia(rawPath)).durationSec);
      updateJob(14 + Math.round(((i + 1) / JOURNEY_BEATS.length) * 18), 'Voiceover Synthesis', `Beat ${i + 1}/${JOURNEY_BEATS.length} ready (${rawDurs[i].toFixed(1)}s)`);
      if (!fromCache && i < JOURNEY_BEATS.length - 1) {
        await new Promise((r) => setTimeout(r, 250));
      }
    }

    // Keep natural emotional voice speed (only gentle nudge if total exceeds 58s Shorts limit)
    const beatPauseSec = 0.28;
    const endPauseSec = 0.85;
    const gapsTotal = beatPauseSec * (JOURNEY_BEATS.length - 1) + endPauseSec;
    const rawSum = rawDurs.reduce((a, b) => a + b, 0);
    let tempo = 1.0;
    if (rawSum + gapsTotal > 57.5) tempo = Math.min(1.08, rawSum / (56.5 - gapsTotal));

    const normWavs: string[] = [];
    const timings: Array<{ startSec: number; exactFrames: number; cutDurSec: number; beat: JourneyBeat }> = [];
    let frameCursor = 0;

    for (let i = 0; i < JOURNEY_BEATS.length; i++) {
      const nw = path.join(workDir, `vo_norm_${i}.wav`);
      if (Math.abs(tempo - 1.0) > 0.015) {
        await runCmd('ffmpeg', ['-y', '-threads', '2', '-i', rawWavs[i], '-af', `atempo=${tempo.toFixed(3)}`, '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', nw]);
      } else {
        await fs.copyFile(rawWavs[i], nw);
      }
      const dur = (await probeMedia(nw)).durationSec;
      normWavs.push(nw);

      const isLast = i === JOURNEY_BEATS.length - 1;
      const desiredSegDur = dur + (isLast ? endPauseSec : beatPauseSec);
      const exactFrames = Math.max(30, Math.round(desiredSegDur * FPS));
      const startSec = frameCursor / FPS;
      timings.push({ startSec, exactFrames, cutDurSec: exactFrames / FPS, beat: JOURNEY_BEATS[i] });
      frameCursor += exactFrames;
    }

    const totalDurSec = frameCursor / FPS; // ZERO cover frames inside playback video!
    const climaxStartSec = timings[3]?.startSec ?? totalDurSec * 0.55;

    updateJob(36, 'Score & Sound Mix', `Mixing emotional piano score (${totalDurSec.toFixed(1)}s) + SFX + Voiceover at -14 LUFS...`);
    const voiceInputs = timings.map((t, idx) => ({ path: normWavs[idx], startSec: t.startSec, gain: 1.62 }));
    const sfxInputs: Array<{ path: string; startSec: number; gain: number }> = [];
    timings.forEach((t) => {
      for (const cue of t.beat.sfxCues) {
        sfxInputs.push({
          path: sfxWavMap[cue.sfx],
          startSec: Math.max(0, t.startSec + cue.offsetFrac * t.cutDurSec),
          gain: cue.gain ?? 0.72,
        });
      }
    });

    const voiceTrackWav = path.join(workDir, 'voice.wav');
    const sfxTrackWav = path.join(workDir, 'sfx.wav');
    const musicWav = path.join(workDir, 'emotional_score.wav');
    const rawMixedWav = path.join(workDir, 'raw_mixed.wav');
    const finalAudioWav = path.join(workDir, 'final_lufs14.wav');

    await assembleStereoPcmTrack(voiceInputs, totalDurSec, voiceTrackWav);
    await assembleStereoPcmTrack(sfxInputs, totalDurSec, sfxTrackWav);
    await buildEmotionalJourneyMusicWav({ totalSec: totalDurSec, climaxStartSec, outWav: musicWav });

    const audibleScoreMixFilter =
      '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.88[mus];' +
      '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=3[vo_sc1][vo_sc2][vo_mix];' +
      '[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.58[sfx];' +
      '[mus][vo_sc1]sidechaincompress=threshold=0.035:ratio=1.65:attack=20:release=280[mus_ducked];' +
      '[sfx][vo_sc2]sidechaincompress=threshold=0.025:ratio=3.2:attack=12:release=180[sfx_ducked];' +
      '[mus_ducked][vo_mix][sfx_ducked]amix=inputs=3:duration=first:dropout_transition=1:normalize=0,alimiter=limit=0.96[outa]';

    await runCmd('ffmpeg', [
      '-y', '-threads', '2',
      '-i', musicWav, '-i', voiceTrackWav, '-i', sfxTrackWav,
      '-filter_complex', audibleScoreMixFilter,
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

    // 1. Render hidden high-CTR Cover Thumbnail using user's cutouts over dark sunset photography
    updateJob(44, 'Cover Thumbnail', 'Rendering high-CTR 1080x1920 cover art (hidden MP4 attached_pic)...');
    const coverHtml = `<!doctype html><html><head><style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body { width: ${SW}px; height: ${SH}px; overflow: hidden; background: #090b10; }
      .bg-photo {
        position: absolute; inset: 0;
        background: url('${sunsetPhotoUri}') center center / cover no-repeat;
        filter: brightness(0.45) contrast(1.18) saturate(1.25) blur(4px);
        transform: scale(1.06);
      }
      .scrim {
        position: absolute; inset: 0;
        background:
          radial-gradient(circle at 50% 44%, rgba(251,191,36,0.22) 0%, rgba(9,11,16,0.68) 72%, rgba(6,8,12,0.92) 100%);
      }
      .sh { filter: drop-shadow(0 26px 34px rgba(0,0,0,0.8)); }
      .portrait-mask {
        -webkit-mask-image: linear-gradient(to bottom, black 80%, transparent 100%);
        mask-image: linear-gradient(to bottom, black 80%, transparent 100%);
      }
    </style></head><body>
      <div class="bg-photo"></div>
      <div class="scrim"></div>
      <img src="${cutoutUris.logo_meer_automation}" class="sh" style="position:absolute; left:225px; top:115px; width:630px;" />
      <img src="${cutoutUris.mr_meer_portrait}" class="sh portrait-mask" style="position:absolute; left:180px; top:480px; width:720px;" />
      <img src="${cutoutUris.prop_silver_play_button}" class="sh" style="position:absolute; left:48px; top:1045px; width:405px; transform:rotate(-7deg);" />
      <img src="${cutoutUris.scene_parents_sunset}" class="sh" style="position:absolute; right:48px; top:1035px; width:435px; transform:rotate(5deg);" />
      <img src="${cutoutUris.tag_dream_big}" class="sh" style="position:absolute; left:170px; top:1465px; width:740px;" />
    </body></html>`;

    const coverPage = await browser.newPage({ viewport: { width: SW, height: SH }, deviceScaleFactor: 1 });
    try {
      await coverPage.setContent(coverHtml, { waitUntil: 'load' });
      await coverPage.screenshot({ path: thumbOutPath, type: 'jpeg', quality: 92 });
    } finally {
      await coverPage.close().catch(() => {});
    }

    // 2. Render each beat: Graded Real Live-Action B-Roll + Native 1080x1920 Transparent RGBA Cutouts Overlay
    const cutsDir = path.join(workDir, 'cuts');
    await fs.mkdir(cutsDir, { recursive: true });
    const cutFiles: string[] = [];

    const lightLeakVideo = path.join(brollDir, 'light_leak_gold.mp4');
    const grainPng = path.join(mayankAssets, 'textures', 'grain.png');
    const baseCss = buildSharedForegroundCss({ anton: antonFontUri, serifBold: serifBoldFontUri });

    for (let i = 0; i < timings.length; i++) {
      const seg = timings[i];
      const { beat, exactFrames, cutDurSec } = seg;
      updateJob(50 + Math.round((i / timings.length) * 40), 'Premiere Compositing', `Compositing Scene ${i + 1}/${timings.length} over real B-roll...`);

      const brollPreparedMp4 = path.join(cutsDir, `broll_${String(i).padStart(2, '0')}.mp4`);
      await preparePremiereBrollClip({
        srcVideo: path.join(brollDir, beat.brollFile),
        lightLeakVideo,
        grainPng,
        durationSec: cutDurSec,
        exactFrames,
        blurSigma: beat.blurSigma,
        gradeBrightness: beat.gradeBrightness,
        gradeSaturation: beat.gradeSaturation,
        useLightLeak: beat.useLightLeak,
        outPath: brollPreparedMp4,
      });

      const captionChunks = buildCaptionChunks(beat.spokenText);
      const html = beat.renderForegroundHtml({
        cutoutUris,
        captionChunks,
        baseCss,
        captionHtml: `<div class="caption-dock"><div class="caption-line" id="captionLine"></div></div>`,
        driverScript: buildForegroundDriver(captionChunks),
      });

      const cutMp4 = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.mp4`);
      const page = await browser.newPage({ viewport: { width: SW, height: SH }, deviceScaleFactor: 1 });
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
            '-i', brollPreparedMp4,
            '-f', 'image2pipe', '-vcodec', 'png', '-r', String(FPS), '-i', 'pipe:0',
            '-filter_complex', '[0:v][1:v]overlay=0:0:shortest=1,setsar=1,format=yuv420p',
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
            else reject(new Error(`Journey scene ${i} composite failed (${code}): ${stderr.slice(-450)}`));
          });

          (async () => {
            try {
              for (let f = 0; f < exactFrames; f++) {
                const tSec = f / FPS;
                await page.evaluate(
                  ({ t, d }) => {
                    const w = window as unknown as {
                      __updateCaption?: (t: number, d: number) => void;
                      __updateFlash?: (t: number, d: number) => void;
                      __setFrameTime?: (t: number, d: number) => void;
                    };
                    if (w.__updateCaption) w.__updateCaption(t, d);
                    if (w.__updateFlash) w.__updateFlash(t, d);
                    if (w.__setFrameTime) w.__setFrameTime(t, d);
                  },
                  { t: tSec, d: cutDurSec }
                );
                const shot = await page.screenshot({ type: 'png', omitBackground: true });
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

    updateJob(93, 'Final Mastering', 'Muxing 1080x1920 H.264 + -14 LUFS AAC audio + hidden cover art...');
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

    // Attach cover photo purely as MP4 attached_pic metadata (zero playback frames!)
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
      throw new Error(`Journey Short FFprobe check failed: ${JSON.stringify(probe)}`);
    }

    await saveProjectCheckpoint({
      jobId: job.id,
      topic: job.title,
      categoryName: job.categoryName,
      format: '9:16',
      targetDurationLabel: `${probe.durationSec.toFixed(0)} seconds`,
      routeEndpoint: '/api/render-mr-meer-journey-short',
      status: 'completed',
      progress: 100,
      stage: 'Verified & Ready',
      completedSteps: ['20/20 user cutouts', 'Real Mixkit cinema B-roll', 'Emotional piano & strings score', 'Synced captions', 'Hidden cover art'],
      nextStep: 'Ready on Gofile',
      beatCount: JOURNEY_BEATS.length,
      completedBeats: JOURNEY_BEATS.map((_, idx) => idx),
      workDir,
      videoUrl: `/outputs/${finalFilename}`,
      thumbnailUrl: `/outputs/${thumbFilename}`,
      seoPack: MR_MEER_JOURNEY_SEO_PACK,
      updatedAt: new Date().toISOString(),
    });

    updateJob(100, 'Verified & Ready', `Rendered ${probe.durationSec.toFixed(1)}s 1080x1920 Premiere-style Short with real B-roll & 20 cutouts.`);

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
