import path from 'node:path';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import {
  producePinterestMotionShort,
  type PinterestBeatSpec,
  type PinterestHtmlContext,
} from './pinterestMotionEngine.ts';
import type { ProbeResult, ProductionJob } from './types.ts';

export const SOAP_BUBBLE_SHORT_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'Sabun Ke Bulbule Mein Rainbow Kahan Se Aata Hai? 🫧🌈 #Shorts #ScienceFacts',
    'Thin-Film Interference Explained: Bina Rang Ke Itne Colors Kaise?! 🤯 #Shorts',
    'Rainbow Ka Raaz! Soap Bubble Science Explained ✨ #Shorts #MrMeerOfficial',
  ],
  description:
    'Kya aapne kabhi socha hai ke sabun ka bulbula bina kisi rang ke bhi itna colorful kaise nazar aata hai? 🫧🌈\nIska raaz kisi dye ya color mein nahi, balki "Thin-Film Interference" naam ke khoobsurat light reaction mein chhupa hai!\n\n👇 Comments mein zaroor batayein: Aapne apni zindagi mein aasman par kitni baar bada sa rainbow dekha hai?\n\n#SoapBubble #ThinFilmInterference #RainbowScience #Shorts #ScienceUrdu #MrMeerOfficial #MotionGraphics',
  tags: 'soap bubble rainbow science urdu, thin film interference explained shorts, sabun ka bulbula colorful kyun hota hai, rainbow ka raaz shorts, mr meer official, science facts roman urdu, light waves interference',
  hashtags: ['#SoapBubble', '#ThinFilmInterference', '#Rainbow', '#Shorts', '#MrMeerOfficial'],
  pinnedComment:
    '🌈 Aapne apni zindagi mein aasman par kitni baar bada sa rainbow dekha hai? Aur kya kabhi uski khoobsurti ko gaur se dekha hai? Comments mein zaroor batayein! 👇✨',
};

const CUSTOM_COVER_IMAGE = path.resolve(
  process.cwd(),
  'public',
  'assets',
  'aistudio',
  'file_00000000f0288211961cee7cab673bca_825725f3.png'
);

const SOAP_BUBBLE_BEATS: PinterestBeatSpec[] = [
  {
    id: 'sb_01_hook',
    spokenText:
      'Kya aapne kabhi socha hai ke sabun ka bulbula bina kisi rang ke bhi itna colorful kaise nazar aata hai? Aakhir iske andar rainbow ke saare colors aate kahan se hain? Chalo dekhte hain!',
    sfxCues: [
      { sfx: 'whoosh', offsetFrac: 0.02, gain: 0.55 },
      { sfx: 'pop', offsetFrac: 0.42, gain: 0.6 },
      { sfx: 'ding', offsetFrac: 0.85, gain: 0.65 },
    ],
    renderHtml: async (ctx: PinterestHtmlContext) => `<!doctype html><html><head><style>
      ${ctx.baseCss()}
      .bubble-wrap {
        position: absolute; left: 50%; top: 50%; width: 640px; height: 640px;
        transform: translate(-50%, -50%);
      }
      .bubble-sphere {
        width: 100%; height: 100%; border-radius: 999px; position: relative; overflow: hidden;
        background:
          radial-gradient(circle at 26% 22%, rgba(255,255,255,0.22) 0%, rgba(15,23,42,0.12) 48%, rgba(56,189,248,0.18) 82%, rgba(236,72,153,0.42) 100%),
          radial-gradient(ellipse at 72% 30%, rgba(52,211,153,0.44) 0%, transparent 52%),
          radial-gradient(ellipse at 25% 74%, rgba(250,204,21,0.42) 0%, transparent 55%),
          radial-gradient(ellipse at 65% 78%, rgba(168,85,247,0.48) 0%, transparent 50%);
        box-shadow:
          inset 0 0 42px rgba(255,255,255,0.42),
          inset 18px -22px 62px rgba(56,189,248,0.48),
          inset -20px 18px 62px rgba(236,72,153,0.45),
          0 0 110px rgba(56,189,248,0.25);
        border: 2.5px solid rgba(255,255,255,0.58);
      }
      .bubble-swirl {
        position: absolute; inset: -18%; border-radius: 999px;
        background:
          radial-gradient(ellipse at 32% 62%, rgba(244,63,94,0.36) 0%, transparent 48%),
          radial-gradient(ellipse at 68% 36%, rgba(56,189,248,0.38) 0%, transparent 46%),
          radial-gradient(ellipse at 48% 82%, rgba(250,204,21,0.30) 0%, transparent 44%);
        mix-blend-mode: screen;
        filter: blur(18px);
      }
      .bubble-arc-svg {
        position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none;
      }
      .mini-b {
        position: absolute; border-radius: 999px;
        border: 1.5px solid rgba(255,255,255,0.55);
        background: radial-gradient(circle at 30% 28%, rgba(255,255,255,0.65), rgba(56,189,248,0.16) 58%, rgba(236,72,153,0.34));
        box-shadow: inset 0 0 16px rgba(255,255,255,0.35);
      }
      .q-mark {
        position: absolute; right: 110px; top: 165px;
        width: 116px; height: 116px; border-radius: 999px;
        background: rgba(15,23,42,0.72); backdrop-filter: blur(14px);
        border: 2px solid rgba(255,209,102,0.75);
        display: flex; align-items: center; justify-content: center;
        font-family: 'EditSerif', Georgia, serif; font-weight: 700; font-size: 68px; color: #FFD166;
        box-shadow: 0 20px 45px rgba(0,0,0,0.45);
      }
    </style></head><body>
      <div class="canvas-bg" id="bgScene">
        <div class="ambient-grid"></div>
        <div class="stage-visual">
          <div class="bubble-wrap" id="heroBubble">
            <div class="bubble-sphere" id="sphere">
              <div class="bubble-swirl" id="swirl"></div>
              <svg class="bubble-arc-svg" viewBox="0 0 640 640" fill="none">
                <path d="M 118 228 A 230 230 0 0 1 255 102" stroke="rgba(255,255,255,0.85)" stroke-width="26" stroke-linecap="round"/>
                <path d="M 88 295 A 245 245 0 0 1 102 252" stroke="rgba(255,255,255,0.65)" stroke-width="18" stroke-linecap="round"/>
                <path d="M 380 545 A 240 240 0 0 0 540 390" stroke="rgba(255,255,255,0.35)" stroke-width="10" stroke-linecap="round"/>
              </svg>
            </div>
          </div>
          <div class="mini-b" id="m1" style="width:94px;height:94px;left:130px;top:270px;"></div>
          <div class="mini-b" id="m2" style="width:68px;height:68px;right:150px;top:940px;"></div>
          <div class="mini-b" id="m3" style="width:118px;height:118px;left:165px;top:980px;"></div>
          <div class="q-mark" id="qBadge">?</div>
        </div>
        ${ctx.captionLayerHtml()}
        <div class="soft-vignette"></div>
        <div class="film-grain"></div>
      </div>
      <script>
        ${ctx.driverScript()}
        window.__setFrameTime = (t, dur) => {
          const intro = __easeOutExpo(Math.min(1, t / 0.9));
          const floatY = Math.sin(t * 1.45) * 18;
          const hb = document.getElementById('heroBubble');
          hb.style.transform = 'translate(-50%, calc(-50% + ' + (floatY + (1 - intro) * 140).toFixed(1) + 'px)) scale(' + (0.65 + intro * 0.35 + Math.sin(t * 2.1) * 0.015).toFixed(3) + ')';
          document.getElementById('swirl').style.transform = 'rotate(' + (t * 26).toFixed(1) + 'deg) scale(' + (1 + Math.sin(t * 1.6) * 0.05).toFixed(3) + ')';
          document.getElementById('sphere').style.filter = 'hue-rotate(' + (t * 42).toFixed(1) + 'deg)';
          document.getElementById('m1').style.transform = 'translateY(' + (Math.cos(t * 1.9) * 22).toFixed(1) + 'px)';
          document.getElementById('m2').style.transform = 'translateY(' + (Math.sin(t * 2.2) * 24).toFixed(1) + 'px)';
          document.getElementById('m3').style.transform = 'translateY(' + (Math.cos(t * 1.5) * 18).toFixed(1) + 'px)';
          const qp = __easeOutBack(Math.min(1, Math.max(0, (t - 1.4) / 0.6)));
          const q = document.getElementById('qBadge');
          q.style.opacity = String(qp);
          q.style.transform = 'scale(' + (0.5 + qp * 0.5).toFixed(3) + ') translateY(' + (Math.sin(t * 2.4) * 8).toFixed(1) + 'px)';
        };
      </script>
    </body></html>`,
  },

  {
    id: 'sb_02_no_dye_light_reaction',
    spokenText:
      'Darasal, sabun ke bulbule mein koi rang nahi milaya jata. Iske rangon ka asli raaz hai roshni ka ek hairat angez scientific reaction!',
    sfxCues: [
      { sfx: 'click', offsetFrac: 0.14, gain: 0.65 },
      { sfx: 'whoosh', offsetFrac: 0.48, gain: 0.65 },
      { sfx: 'ding', offsetFrac: 0.72, gain: 0.7 },
    ],
    renderHtml: async (ctx: PinterestHtmlContext) => `<!doctype html><html><head><style>
      ${ctx.baseCss()}
      .drop-row {
        position: absolute; left: 50%; top: 260px; transform: translateX(-50%);
        display: flex; align-items: center; gap: 46px;
      }
      .pigment {
        width: 92px; height: 92px; border-radius: 999px;
        box-shadow: inset 0 -12px 24px rgba(0,0,0,0.45), 0 14px 30px rgba(0,0,0,0.4);
      }
      .slash-svg {
        position: absolute; left: 50%; top: 215px; width: 460px; height: 185px;
        transform: translateX(-50%); pointer-events: none; z-index: 30;
      }
      .no-dye-pill {
        position: absolute; left: 50%; top: 430px; transform: translateX(-50%);
      }
      .sunbeam {
        position: absolute; left: -120px; top: 530px; width: 1300px; height: 420px;
        background: linear-gradient(90deg, rgba(255,209,102,0.58) 0%, rgba(255,209,102,0.18) 55%, transparent 100%);
        transform: rotate(-16deg); transform-origin: left center; filter: blur(18px);
        pointer-events: none;
      }
      .clear-orb {
        position: absolute; left: 50%; top: 790px; width: 390px; height: 390px;
        transform: translate(-50%, -50%); border-radius: 999px;
        border: 2.5px solid rgba(255,255,255,0.65);
        background: radial-gradient(circle at 30% 28%, rgba(255,255,255,0.6), rgba(255,255,255,0.06) 55%, rgba(56,189,248,0.18));
        box-shadow: inset 0 0 42px rgba(255,255,255,0.28), 0 0 80px rgba(255,209,102,0.22);
      }
      .light-pill {
        position: absolute; left: 50%; top: 1055px; transform: translateX(-50%);
      }
    </style></head><body>
      <div class="canvas-bg">
        <div class="ambient-grid"></div>
        <div class="stage-visual">
          <div class="drop-row" id="drops">
            <div class="pigment" style="background:radial-gradient(circle at 35% 30%, #fca5a5, #dc2626);"></div>
            <div class="pigment" style="background:radial-gradient(circle at 35% 30%, #fde047, #d97706);"></div>
            <div class="pigment" style="background:radial-gradient(circle at 35% 30%, #93c5fd, #2563eb);"></div>
          </div>
          <svg class="slash-svg" viewBox="0 0 460 185">
            <line id="slashLine" x1="35" y1="155" x2="425" y2="30" stroke="#FF4A64" stroke-width="18" stroke-linecap="round" stroke-dasharray="460" stroke-dashoffset="460"/>
          </svg>
          <div class="point-pill no-dye-pill" id="noDye" style="border-color:#FF4A64; color:#FF4A64;">NO DYE / NO COLOR</div>

          <div class="sunbeam" id="sunBeam"></div>
          <div class="clear-orb" id="clearOrb"></div>
          <div class="point-pill light-pill" id="lightPill" style="border-color:#FFD166; color:#FFD166;">LIGHT REACTION</div>
        </div>
        ${ctx.captionLayerHtml()}
        <div class="soft-vignette"></div>
        <div class="film-grain"></div>
      </div>
      <script>
        ${ctx.driverScript()}
        window.__setFrameTime = (t, dur) => {
          const sp = __easeOutExpo(Math.min(1, Math.max(0, (t - 0.5) / 0.7)));
          document.getElementById('slashLine').setAttribute('stroke-dashoffset', String((1 - sp) * 460));
          const drops = document.getElementById('drops');
          drops.style.opacity = String(1 - sp * 0.55);
          const nd = document.getElementById('noDye');
          nd.style.opacity = String(sp);

          const lp = __easeOutExpo(Math.min(1, Math.max(0, (t - 2.3) / 1.1)));
          const sb = document.getElementById('sunBeam');
          sb.style.opacity = String(lp);
          sb.style.transform = 'rotate(-16deg) scaleX(' + (0.2 + lp * 0.8).toFixed(3) + ')';
          const orb = document.getElementById('clearOrb');
          orb.style.transform = 'translate(-50%, -50%) scale(' + (0.85 + lp * 0.15 + Math.sin(t * 1.8) * 0.02).toFixed(3) + ')';
          orb.style.filter = 'saturate(' + (1 + lp * 1.6).toFixed(2) + ') hue-rotate(' + (lp * t * 35).toFixed(1) + 'deg)';
          document.getElementById('lightPill').style.opacity = String(lp);
        };
      </script>
    </body></html>`,
  },

  {
    id: 'sb_03_cross_section_reflection',
    spokenText:
      'Jab sunlight bulbule ki patli si layer par parti hai, toh roshni ka kuch hissa bahar reflect hota hai, jabke kuch layer ke andar jaakar doosri satah se reflect hota hai.',
    sfxCues: [
      { sfx: 'whoosh', offsetFrac: 0.05, gain: 0.6 },
      { sfx: 'pop', offsetFrac: 0.38, gain: 0.65 },
      { sfx: 'click', offsetFrac: 0.68, gain: 0.68 },
    ],
    renderHtml: async (ctx: PinterestHtmlContext) => `<!doctype html><html><head><style>
      ${ctx.baseCss()}
      .optics-svg { position: absolute; inset: 0; width: 1080px; height: 1380px; }
      .lbl-badge {
        position: absolute; padding: 10px 22px; border-radius: 999px;
        background: rgba(15,23,42,0.8); border: 1.5px solid rgba(255,255,255,0.22);
        font-size: 24px; font-weight: 800; letter-spacing: 2px; color: #e2e8f0;
      }
    </style></head><body>
      <div class="canvas-bg">
        <div class="ambient-grid"></div>
        <div class="stage-visual">
          <svg class="optics-svg" viewBox="0 0 1080 1380" fill="none">
            <defs>
              <linearGradient id="filmGrad" x1="0" y1="620" x2="0" y2="850" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="rgba(56,189,248,0.34)"/>
                <stop offset="50%" stop-color="rgba(168,85,247,0.24)"/>
                <stop offset="100%" stop-color="rgba(236,72,153,0.34)"/>
              </linearGradient>
            </defs>

            <path d="M 60 640 Q 540 580 1020 640 L 1020 845 Q 540 785 60 845 Z" fill="url(#filmGrad)"/>
            <path d="M 60 640 Q 540 580 1020 640" stroke="#7dd3fc" stroke-width="5"/>
            <path d="M 60 845 Q 540 785 1020 845" stroke="#f472b6" stroke-width="5"/>

            <path id="rayIn" d="M 110 210 L 420 612" stroke="#FFD166" stroke-width="11" stroke-linecap="round" stroke-dasharray="550" stroke-dashoffset="550"/>
            <path id="rayOuter" d="M 420 612 L 725 225" stroke="#38BDF8" stroke-width="10" stroke-linecap="round" stroke-dasharray="540" stroke-dashoffset="540"/>
            <path id="rayTrans" d="M 420 612 L 548 808" stroke="#FFD166" stroke-width="8" stroke-dasharray="300" stroke-dashoffset="300"/>
            <path id="rayInner" d="M 548 808 L 675 618 L 930 275" stroke="#F472B6" stroke-width="10" stroke-linecap="round" stroke-dasharray="680" stroke-dashoffset="680"/>

            <circle id="hit1" cx="420" cy="612" r="14" fill="#FFD166" opacity="0"/>
            <circle id="hit2" cx="548" cy="808" r="14" fill="#F472B6" opacity="0"/>
          </svg>

          <div class="lbl-badge" style="left:82px; top:140px; border-color:#FFD166; color:#FFD166;">SUNLIGHT</div>
          <div class="lbl-badge" id="lWave1" style="left:505px; top:140px; border-color:#38BDF8; color:#38BDF8; opacity:0;">WAVE 1 · OUTER</div>
          <div class="lbl-badge" id="lWave2" style="right:62px; top:265px; border-color:#F472B6; color:#F472B6; opacity:0;">WAVE 2 · INNER</div>
          <div class="lbl-badge" style="left:82px; top:550px;">OUTER SURFACE</div>
          <div class="lbl-badge" style="left:82px; top:868px;">INNER SURFACE</div>
        </div>
        ${ctx.captionLayerHtml()}
        <div class="soft-vignette"></div>
        <div class="film-grain"></div>
      </div>
      <script>
        ${ctx.driverScript()}
        window.__setFrameTime = (t, dur) => {
          const pIn = __easeOutExpo(Math.min(1, t / 0.95));
          document.getElementById('rayIn').setAttribute('stroke-dashoffset', String((1 - pIn) * 550));
          document.getElementById('hit1').setAttribute('opacity', String(t > 0.65 ? 1 : 0));

          const p1 = __easeOutExpo(Math.min(1, Math.max(0, (t - 0.8) / 1.2)));
          document.getElementById('rayOuter').setAttribute('stroke-dashoffset', String((1 - p1) * 540));
          document.getElementById('lWave1').style.opacity = String(p1);

          const pt = __easeOutExpo(Math.min(1, Math.max(0, (t - 1.5) / 0.8)));
          document.getElementById('rayTrans').setAttribute('stroke-dashoffset', String((1 - pt) * 300));
          document.getElementById('hit2').setAttribute('opacity', String(t > 2.0 ? 1 : 0));

          const p2 = __easeOutExpo(Math.min(1, Math.max(0, (t - 2.15) / 1.3)));
          document.getElementById('rayInner').setAttribute('stroke-dashoffset', String((1 - p2) * 680));
          document.getElementById('lWave2').style.opacity = String(p2);
        };
      </script>
    </body></html>`,
  },

  {
    id: 'sb_04_thin_film_interference',
    spokenText:
      'Ye dono light waves aapas mein milkar ek doosre ko kabhi mazboot aur kabhi kamzor kar deti hain. Is process ko Thin-Film Interference kehte hain.',
    sfxCues: [
      { sfx: 'riser', offsetFrac: 0.12, gain: 0.52 },
      { sfx: 'ding', offsetFrac: 0.62, gain: 0.72 },
    ],
    renderHtml: async (ctx: PinterestHtmlContext) => `<!doctype html><html><head><style>
      ${ctx.baseCss()}
      .wave-card {
        position: absolute; left: 74px; right: 74px; border-radius: 28px;
        background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(18px);
        border: 1.5px solid rgba(255,255,255,0.16); padding: 26px 32px;
        box-shadow: 0 24px 54px rgba(0,0,0,0.45);
      }
      .wc-top { font-size: 26px; font-weight: 800; letter-spacing: 2.5px; margin-bottom: 10px; }
      canvas { width: 100%; height: 220px; display: block; }
      .concept-box {
        position: absolute; left: 86px; right: 86px; top: 880px;
        background: linear-gradient(135deg, rgba(56,189,248,0.18), rgba(236,72,153,0.18));
        backdrop-filter: blur(22px); border: 2px solid rgba(255,255,255,0.28);
        border-radius: 26px; padding: 30px 36px; text-align: center;
        box-shadow: 0 24px 60px rgba(0,0,0,0.52);
      }
      .concept-sub { font-family: 'EditSerif', serif; font-style: italic; font-size: 28px; color: #94a3b8; }
      .concept-main {
        font-family: 'EditSans', sans-serif; font-size: 64px; letter-spacing: 2px;
        color: #FFFFFF; margin-top: 4px; text-shadow: 0 6px 24px rgba(56,189,248,0.45);
      }
    </style></head><body>
      <div class="canvas-bg">
        <div class="ambient-grid"></div>
        <div class="stage-visual">
          <div class="wave-card" style="top:130px; border-color:rgba(59,224,122,0.55);">
            <div class="wc-top" style="color:#3BE07A;">IN PHASE · MAZBOOT (CONSTRUCTIVE)</div>
            <canvas id="cStrong" width="860" height="220"></canvas>
          </div>

          <div class="wave-card" style="top:505px; border-color:rgba(255,74,100,0.55);">
            <div class="wc-top" style="color:#FF4A64;">OUT OF PHASE · KAMZOR (DESTRUCTIVE)</div>
            <canvas id="cWeak" width="860" height="220"></canvas>
          </div>

          <div class="concept-box" id="cBox">
            <div class="concept-sub">Scientific Phenomenon</div>
            <div class="concept-main">THIN-FILM INTERFERENCE</div>
          </div>
        </div>
        ${ctx.captionLayerHtml()}
        <div class="soft-vignette"></div>
        <div class="film-grain"></div>
      </div>
      <script>
        ${ctx.driverScript()}
        const drawWaves = (canvasId, phaseDiff, sumColor, t) => {
          const c = document.getElementById(canvasId);
          const g = c.getContext('2d');
          const W = c.width, H = c.height, mid = H / 2;
          g.clearRect(0, 0, W, H);
          g.strokeStyle = 'rgba(255,255,255,0.14)';
          g.lineWidth = 2;
          g.beginPath(); g.moveTo(0, mid); g.lineTo(W, mid); g.stroke();
          const plot = (fn, col, lw, dash) => {
            g.save();
            g.strokeStyle = col; g.lineWidth = lw;
            if (dash) g.setLineDash([8, 8]);
            g.beginPath();
            for (let x = 0; x <= W; x += 6) {
              const y = mid - fn(x);
              if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
            }
            g.stroke();
            g.restore();
          };
          const k = 0.028, spd = t * 5.2;
          const w1 = (x) => Math.sin(x * k - spd) * 34;
          const w2 = (x) => Math.sin(x * k - spd + phaseDiff) * 34;
          plot(w1, 'rgba(56,189,248,0.65)', 3, true);
          plot(w2, 'rgba(244,114,182,0.65)', 3, true);
          plot((x) => w1(x) + w2(x), sumColor, 6, false);
        };
        window.__setFrameTime = (t, dur) => {
          drawWaves('cStrong', 0.0, '#3BE07A', t);
          drawWaves('cWeak', Math.PI, '#FF4A64', t);
          const cp = __easeOutExpo(Math.min(1, Math.max(0, (t - 2.2) / 0.9)));
          const box = document.getElementById('cBox');
          box.style.opacity = String(cp);
          box.style.transform = 'translateY(' + ((1 - cp) * 45).toFixed(1) + 'px) scale(' + (0.92 + cp * 0.08).toFixed(3) + ')';
        };
      </script>
    </body></html>`,
  },

  {
    id: 'sb_05_thickness_color_shift',
    spokenText:
      'Isi wajah se humein bulbule par rainbow jaise khoobsurat rang nazar aate hain. Aur jaise hi bulbule ki layer ki motai badalti hai, uske rang bhi badalne lagte hain!',
    sfxCues: [
      { sfx: 'whoosh', offsetFrac: 0.08, gain: 0.55 },
      { sfx: 'pop', offsetFrac: 0.55, gain: 0.65 },
    ],
    renderHtml: async (ctx: PinterestHtmlContext) => `<!doctype html><html><head><style>
      ${ctx.baseCss()}
      .prism-bubble {
        position: absolute; left: 50%; top: 430px; width: 520px; height: 520px;
        transform: translate(-50%, -50%); border-radius: 999px; overflow: hidden;
        border: 3px solid rgba(255,255,255,0.62);
        background:
          radial-gradient(circle at 28% 24%, rgba(255,255,255,0.24) 0%, rgba(15,23,42,0.14) 50%, rgba(56,189,248,0.28) 84%, rgba(244,63,94,0.44) 100%),
          radial-gradient(ellipse at 70% 25%, rgba(52,211,153,0.48) 0%, transparent 55%),
          radial-gradient(ellipse at 25% 75%, rgba(251,191,36,0.48) 0%, transparent 55%),
          radial-gradient(ellipse at 75% 78%, rgba(168,85,247,0.48) 0%, transparent 52%);
        box-shadow:
          inset 0 0 46px rgba(255,255,255,0.48),
          inset 18px -22px 58px rgba(56,189,248,0.45),
          inset -18px 18px 58px rgba(244,63,94,0.45),
          0 0 95px rgba(56,189,248,0.28);
      }
      .prism-gloss {
        position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none;
      }
      .gauge-box {
        position: absolute; left: 96px; right: 96px; top: 775px;
        background: rgba(15,23,42,0.78); backdrop-filter: blur(18px);
        border: 1.5px solid rgba(255,255,255,0.22); border-radius: 26px;
        padding: 28px 34px; box-shadow: 0 22px 48px rgba(0,0,0,0.48);
      }
      .gauge-hdr { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 18px; }
      .gauge-lbl { font-size: 26px; font-weight: 800; letter-spacing: 2px; color: #94a3b8; }
      .gauge-val { font-size: 46px; font-weight: 900; color: #FFD166; }
      .gauge-track {
        height: 28px; border-radius: 999px; overflow: hidden;
        background: rgba(255,255,255,0.12); position: relative;
      }
      .gauge-fill {
        height: 100%; border-radius: 999px;
        background: linear-gradient(90deg, #a855f7, #38bdf8, #34d399, #fbbf24, #f43f5e);
      }
      .shift-pill {
        position: absolute; left: 50%; top: 990px; transform: translateX(-50%);
      }
    </style></head><body>
      <div class="canvas-bg">
        <div class="ambient-grid"></div>
        <div class="stage-visual">
          <div class="prism-bubble" id="pBubble">
            <svg class="prism-gloss" viewBox="0 0 520 520" fill="none">
              <path d="M 96 186 A 188 188 0 0 1 206 84" stroke="rgba(255,255,255,0.85)" stroke-width="22" stroke-linecap="round"/>
              <path d="M 74 238 A 196 196 0 0 1 84 206" stroke="rgba(255,255,255,0.65)" stroke-width="14" stroke-linecap="round"/>
            </svg>
          </div>
          <div class="gauge-box">
            <div class="gauge-hdr">
              <div class="gauge-lbl">FILM THICKNESS</div>
              <div class="gauge-val" id="nmVal">600 nm</div>
            </div>
            <div class="gauge-track"><div class="gauge-fill" id="gFill" style="width:88%;"></div></div>
          </div>
          <div class="point-pill shift-pill" style="border-color:#38BDF8; color:#38BDF8;">THICKNESS = NEW COLOR</div>
        </div>
        ${ctx.captionLayerHtml()}
        <div class="soft-vignette"></div>
        <div class="film-grain"></div>
      </div>
      <script>
        ${ctx.driverScript()}
        window.__setFrameTime = (t, dur) => {
          const sweep = 0.5 + 0.5 * Math.cos(t * 1.4);
          const nm = Math.round(140 + sweep * 460);
          document.getElementById('nmVal').textContent = nm + ' nm';
          document.getElementById('gFill').style.width = (22 + sweep * 74).toFixed(1) + '%';
          const b = document.getElementById('pBubble');
          b.style.filter = 'hue-rotate(' + (t * 82).toFixed(1) + 'deg)';
          b.style.transform = 'translate(-50%, calc(-50% + ' + (Math.sin(t * 1.8) * 14).toFixed(1) + 'px)) scale(' + (0.96 + Math.sin(t * 2.2) * 0.03).toFixed(3) + ')';
        };
      </script>
    </body></html>`,
  },

  {
    id: 'sb_06_sky_rainbow_outro',
    spokenText:
      'Waise aapne apni zindagi mein aasman par kitni baar bada sa rainbow dekha hai? Aur kya kabhi uski khoobsurti ko gaur se dekha hai? Comments mein zaroor batana!',
    sfxCues: [
      { sfx: 'ding', offsetFrac: 0.08, gain: 0.72 },
      { sfx: 'pop', offsetFrac: 0.68, gain: 0.65 },
    ],
    renderHtml: async (ctx: PinterestHtmlContext) => `<!doctype html><html><head><style>
      ${ctx.baseCss()}
      .sky-wrap {
        position: absolute; inset: 0;
        background: radial-gradient(circle at 50% 42%, rgba(56,189,248,0.22), transparent 62%);
      }
      .rainbow-svg { position: absolute; left: 40px; top: 150px; width: 1000px; height: 640px; }
      .comment-pill {
        position: absolute; left: 50%; top: 760px; transform: translateX(-50%);
        background: rgba(15, 23, 42, 0.78); backdrop-filter: blur(20px);
        border: 2px solid #FFD166; border-radius: 26px;
        padding: 26px 46px; text-align: center;
        box-shadow: 0 24px 60px rgba(0,0,0,0.52);
        min-width: 720px;
      }
      .cp-q { font-size: 40px; font-weight: 900; color: #FFFFFF; letter-spacing: 0.5px; }
      .cp-sub { font-size: 28px; font-weight: 800; letter-spacing: 2.5px; color: #FFD166; margin-top: 8px; }
      .float-orb {
        position: absolute; border-radius: 999px;
        border: 2px solid rgba(255,255,255,0.45);
        background: radial-gradient(circle at 30% 30%, rgba(255,255,255,0.6), rgba(56,189,248,0.2), rgba(236,72,153,0.25));
      }
    </style></head><body>
      <div class="canvas-bg">
        <div class="ambient-grid"></div>
        <div class="sky-wrap stage-visual">
          <svg class="rainbow-svg" viewBox="0 0 1000 640" fill="none" style="filter:drop-shadow(0 0 22px rgba(56,189,248,0.28));">
            <path id="rb1" d="M 70 540 A 430 430 0 0 1 930 540" stroke="rgba(239,68,68,0.78)" stroke-width="24" stroke-linecap="round" stroke-dasharray="1400" stroke-dashoffset="1400"/>
            <path id="rb2" d="M 94 540 A 406 406 0 0 1 906 540" stroke="rgba(249,115,22,0.78)" stroke-width="24" stroke-linecap="round" stroke-dasharray="1400" stroke-dashoffset="1400"/>
            <path id="rb3" d="M 118 540 A 382 382 0 0 1 882 540" stroke="rgba(250,204,21,0.78)" stroke-width="24" stroke-linecap="round" stroke-dasharray="1400" stroke-dashoffset="1400"/>
            <path id="rb4" d="M 142 540 A 358 358 0 0 1 858 540" stroke="rgba(34,197,94,0.78)" stroke-width="24" stroke-linecap="round" stroke-dasharray="1400" stroke-dashoffset="1400"/>
            <path id="rb5" d="M 166 540 A 334 334 0 0 1 834 540" stroke="rgba(56,189,248,0.78)" stroke-width="24" stroke-linecap="round" stroke-dasharray="1400" stroke-dashoffset="1400"/>
            <path id="rb6" d="M 190 540 A 310 310 0 0 1 810 540" stroke="rgba(168,85,247,0.78)" stroke-width="24" stroke-linecap="round" stroke-dasharray="1400" stroke-dashoffset="1400"/>
          </svg>
          <div class="float-orb" id="fo1" style="width:128px;height:128px;left:160px;top:520px;"></div>
          <div class="float-orb" id="fo2" style="width:94px;height:94px;right:150px;top:490px;"></div>

          <div class="comment-pill" id="cPrompt">
            <div class="cp-q">KITNI BAAR RAINBOW DEKHA? 🌈</div>
            <div class="cp-sub">COMMENTS MEIN ZAROOR BATANA!</div>
          </div>
        </div>
        ${ctx.captionLayerHtml()}
        <div class="soft-vignette"></div>
        <div class="film-grain"></div>
      </div>
      <script>
        ${ctx.driverScript()}
        window.__setFrameTime = (t, dur) => {
          ['rb1','rb2','rb3','rb4','rb5','rb6'].forEach((id, i) => {
            const localP = __easeOutExpo(Math.min(1, Math.max(0, (t - i * 0.12) / 1.5)));
            document.getElementById(id).setAttribute('stroke-dashoffset', String((1 - localP) * 1400));
          });
          document.getElementById('fo1').style.transform = 'translateY(' + (Math.sin(t * 1.6) * 20).toFixed(1) + 'px)';
          document.getElementById('fo2').style.transform = 'translateY(' + (Math.cos(t * 1.9) * 20).toFixed(1) + 'px)';
          const cp = __easeOutBack(Math.min(1, Math.max(0, (t - 1.6) / 0.65)));
          const box = document.getElementById('cPrompt');
          box.style.opacity = String(cp);
          box.style.transform = 'translateX(-50%) scale(' + (0.85 + cp * 0.15 + Math.sin(t * 4) * 0.015).toFixed(3) + ')';
        };
      </script>
    </body></html>`,
  },
];

export async function produceSoapBubblePinterestShort(params: {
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

  const result = await producePinterestMotionShort({
    job,
    beats: SOAP_BUBBLE_BEATS,
    outputDir,
    customCoverImagePath: CUSTOM_COVER_IMAGE,
    renderFallbackCoverHtml: ({ antonFontUri, grainDataUri }) => `<!doctype html><html><head><style>
      @font-face { font-family:'Anton'; src:url('${antonFontUri}') format('truetype'); }
      * { box-sizing:border-box; margin:0; padding:0; }
      html,body {
        width:1080px; height:1920px; overflow:hidden; position:relative;
        background:
          radial-gradient(circle at 18% 12%, rgba(250,204,21,0.28), transparent 36%),
          radial-gradient(circle at 82% 28%, rgba(52,211,153,0.26), transparent 40%),
          linear-gradient(180deg, #062116 0%, #09352a 38%, #0a4e73 62%, #1d87e4 82%, #7dd3fc 100%);
        font-family:'Anton', Impact, sans-serif;
      }
      .bubble-big {
        position:absolute; left:110px; top:60px; width:740px; height:740px; border-radius:999px; overflow:hidden;
        border:5px solid rgba(255,255,255,0.85);
        background:
          radial-gradient(circle at 25% 22%, rgba(255,255,255,0.34) 0%, rgba(8,28,36,0.28) 46%, rgba(56,189,248,0.45) 82%, rgba(236,72,153,0.6) 100%),
          radial-gradient(ellipse at 68% 28%, rgba(34,211,238,0.6) 0%, transparent 52%),
          radial-gradient(ellipse at 26% 74%, rgba(250,204,21,0.6) 0%, transparent 54%),
          radial-gradient(ellipse at 72% 76%, rgba(168,85,247,0.62) 0%, transparent 50%);
        box-shadow:
          inset 0 0 54px rgba(255,255,255,0.68),
          inset 22px -24px 66px rgba(56,189,248,0.65),
          inset -24px 20px 66px rgba(244,63,94,0.6),
          0 0 110px rgba(255,255,255,0.36);
      }
      .arrow { position:absolute; right:26px; top:70px; width:270px; height:230px; }
      .title-banner { position:absolute; left:52px; right:52px; top:775px; text-align:center; transform:rotate(-4.5deg); }
      .red-stroke {
        background: linear-gradient(90deg, #b91c1c, #ef4444, #b91c1c);
        padding: 16px 38px; border-radius: 18px;
        box-shadow: 0 22px 48px rgba(0,0,0,0.68);
        border: 3px solid rgba(255,255,255,0.18);
      }
      .w1 { font-size:190px; line-height:0.95; color:#fde047; -webkit-text-stroke:9px #000; paint-order:stroke fill; text-shadow:0 12px 24px rgba(0,0,0,0.65); }
      .w2 { font-size:168px; line-height:0.98; color:#ffffff; -webkit-text-stroke:9px #000; paint-order:stroke fill; margin-top:10px; text-shadow:0 12px 24px rgba(0,0,0,0.65); }
      .w2 span { color:#fde047; }
      .rb-svg { position:absolute; left:0; bottom:0; width:1080px; height:640px; filter:blur(2px) drop-shadow(0 0 32px rgba(255,255,255,0.45)); }
      .mini-c { position:absolute; border-radius:999px; border:2.5px solid rgba(255,255,255,0.75); background:radial-gradient(circle at 30% 28%, rgba(255,255,255,0.75), rgba(56,189,248,0.28) 60%, rgba(236,72,153,0.4)); }
      .grain { position:absolute; inset:0; background:url('${grainDataUri}') repeat; opacity:0.12; mix-blend-mode:overlay; }
    </style></head><body>
      <div class="bubble-big">
        <svg viewBox="0 0 740 740" style="width:100%;height:100%;" fill="none">
          <path d="M 136 264 A 265 265 0 0 1 295 118" stroke="rgba(255,255,255,0.9)" stroke-width="30" stroke-linecap="round"/>
          <path d="M 102 342 A 280 280 0 0 1 118 292" stroke="rgba(255,255,255,0.7)" stroke-width="20" stroke-linecap="round"/>
        </svg>
      </div>
      <div class="mini-c" style="width:130px;height:130px;right:40px;top:290px;"></div>
      <div class="mini-c" style="width:140px;height:140px;right:55px;top:510px;"></div>
      <div class="mini-c" style="width:105px;height:105px;left:45px;top:630px;"></div>
      <svg class="arrow" viewBox="0 0 260 220" fill="none"><path d="M 235 45 Q 140 20 65 135" stroke="#fff" stroke-width="28" stroke-linecap="round"/><path d="M 235 45 Q 140 20 65 135" stroke="#dc2626" stroke-width="18" stroke-linecap="round"/><polygon points="26,178 114,158 58,92" fill="#dc2626" stroke="#fff" stroke-width="6"/></svg>
      <div class="title-banner">
        <div class="red-stroke"><div class="w1">Rainbow</div></div>
        <div class="w2">Ka <span>Raaz!</span></div>
      </div>
      <svg class="rb-svg" viewBox="0 0 1080 640" fill="none">
        <path d="M 180 640 A 520 520 0 0 1 1120 260" stroke="rgba(239,68,68,0.85)" stroke-width="28"/>
        <path d="M 212 640 A 488 488 0 0 1 1120 292" stroke="rgba(249,115,22,0.85)" stroke-width="28"/>
        <path d="M 244 640 A 456 456 0 0 1 1120 324" stroke="rgba(250,204,21,0.85)" stroke-width="28"/>
        <path d="M 276 640 A 424 424 0 0 1 1120 356" stroke="rgba(34,197,94,0.85)" stroke-width="28"/>
        <path d="M 308 640 A 392 392 0 0 1 1120 388" stroke="rgba(56,189,248,0.85)" stroke-width="28"/>
        <path d="M 340 640 A 360 360 0 0 1 1120 420" stroke="rgba(168,85,247,0.85)" stroke-width="28"/>
      </svg>
      <div class="mini-c" style="width:190px;height:190px;left:280px;bottom:340px;"></div>
      <div class="mini-c" style="width:170px;height:170px;right:45px;bottom:200px;"></div>
      <div class="grain"></div>
    </body></html>`,
    updateJob,
  });

  await saveProjectCheckpoint({
    jobId: job.id,
    topic: job.title,
    categoryName: job.categoryName,
    format: '9:16',
    targetDurationLabel: '42–50 seconds',
    routeEndpoint: '/api/render-soap-bubble-short',
    status: 'completed',
    progress: 100,
    stage: 'Verified & Ready',
    completedSteps: ['pinterest_design', 'voice_ready', 'music_mastered', 'hidden_cover_attached', 'final_mp4_verified'],
    nextStep: 'Completed',
    beatCount: SOAP_BUBBLE_BEATS.length,
    completedBeats: SOAP_BUBBLE_BEATS.map((_, i) => i),
    workDir,
    seoPack: SOAP_BUBBLE_SHORT_SEO_PACK,
    videoUrl: result.videoUrl,
    thumbnailUrl: result.thumbnailUrl,
    downloadName: result.downloadName,
    durationSec: result.probe.durationSec,
    updatedAt: new Date().toISOString(),
  });

  return result;
}
