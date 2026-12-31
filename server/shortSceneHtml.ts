export interface ShortBeatTiming {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface ShortCutWindow {
  id: string;
  startSec: number;
  endSec: number;
  kind: 'video_seq' | 'image';
  assetBase: string;
  frameCount?: number;
  fps?: number;
  motion: 'push_in' | 'pull_out' | 'pan_up' | 'impact_crack' | 'xray_scan' | 'mri_zoom' | 'safe_glow';
}

export interface ShortTimelineConfig {
  totalDurationSec: number;
  thumbnailStartSec: number;
  crackSec: number;
  bubblePopSec: number;
  xraySweepStartSec: number;
  mriZoomStartSec: number;
  beats: ShortBeatTiming[];
  cuts: ShortCutWindow[];
  channelName: string;
  channelHandle: string;
}

export function buildKnuckleShortStageHtml(config: ShortTimelineConfig): string {
  const safeJson = JSON.stringify(config);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1080px;
    height: 1920px;
    overflow: hidden;
    background: #04060b;
    font-family: "Liberation Sans Narrow", "Liberation Sans", "DejaVu Sans", sans-serif;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 1080px;
    height: 1920px;
    display: block;
  }
</style>
</head>
<body>
<canvas id="compCanvas" width="1080" height="1920"></canvas>
<script type="module">
const CFG = ${safeJson};
const W = 1080;
const H = 1920;

const canvas = document.getElementById('compCanvas');
const ctx = canvas.getContext('2d');

// ---------------- PRELOAD IMAGES & VIDEO SEQUENCES ----------------
const loadedAssets = new Map();

function loadImg(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load ' + url));
    img.src = url;
  });
}

async function preloadAll() {
  const tasks = [];
  for (const cut of CFG.cuts) {
    if (cut.kind === 'image') {
      tasks.push(
        loadImg(cut.assetBase).then((img) => {
          loadedAssets.set(cut.id, [img]);
        })
      );
    } else {
      const count = cut.frameCount || 1;
      const arr = new Array(count);
      loadedAssets.set(cut.id, arr);
      for (let i = 0; i < count; i++) {
        const idxStr = String(i + 1).padStart(4, '0');
        const url = cut.assetBase + '/f_' + idxStr + '.jpg';
        tasks.push(
          loadImg(url).then((img) => {
            arr[i] = img;
          })
        );
      }
    }
  }
  await Promise.all(tasks);
}

// ---------------- WORD TIMING PRECOMPUTE ----------------
const wordEvents = [];
for (const beat of CFG.beats) {
  const rawWords = beat.text.replace(/\\s+/g, ' ').trim().split(' ').filter(Boolean);
  const weights = rawWords.map((w) => Math.max(2, w.replace(/[^a-zA-Z0-9]/g, '').length + 1.5));
  const sumW = weights.reduce((a, b) => a + b, 0) || 1;
  const dur = Math.max(0.4, beat.endSec - beat.startSec - 0.05);
  let cur = beat.startSec;
  const chunkSize = 3;
  const beatWordEntries = rawWords.map((word, idx) => {
    const wDur = (weights[idx] / sumW) * dur;
    const entry = {
      word,
      start: cur,
      end: cur + wDur,
      beatId: beat.id,
    };
    cur += wDur;
    return entry;
  });
  for (let i = 0; i < beatWordEntries.length; i += chunkSize) {
    const slice = beatWordEntries.slice(i, i + chunkSize);
    wordEvents.push({
      start: slice[0].start,
      end: slice[slice.length - 1].end + 0.06,
      words: slice,
    });
  }
}

// Subtle film grain plate
const grainCanvas = document.createElement('canvas');
grainCanvas.width = 270;
grainCanvas.height = 480;
const gCtx = grainCanvas.getContext('2d');
const gImg = gCtx.createImageData(270, 480);
for (let i = 0; i < gImg.data.length; i += 4) {
  const v = 120 + Math.floor((Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1) * 32);
  gImg.data[i] = v;
  gImg.data[i + 1] = v;
  gImg.data[i + 2] = v;
  gImg.data[i + 3] = 14;
}
gCtx.putImageData(gImg, 0, 0);

// Ambient optical bokeh particles
const particles = Array.from({ length: 28 }, (_, i) => ({
  x: ((i * 197 + 43) % 100) / 100,
  y: ((i * 313 + 17) % 100) / 100,
  r: 2.2 + (i % 5) * 1.4,
  speed: 0.018 + (i % 6) * 0.009,
  alpha: 0.08 + (i % 4) * 0.05,
}));

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
function easeOutCubic(x) {
  const u = clamp(x, 0, 1);
  return 1 - Math.pow(1 - u, 3);
}
function easeInOutQuad(x) {
  const u = clamp(x, 0, 1);
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
}

function drawCoverImage(img, zoom, panX, panY, rotRad) {
  if (!img || !img.width || !img.height) return;
  const imgAspect = img.width / img.height;
  const canvasAspect = W / H;
  let drawW, drawH;
  if (imgAspect > canvasAspect) {
    drawH = H * zoom;
    drawW = drawH * imgAspect;
  } else {
    drawW = W * zoom;
    drawH = drawW / imgAspect;
  }
  ctx.save();
  ctx.translate(W / 2 + panX, H / 2 + panY);
  if (rotRad) ctx.rotate(rotRad);
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

function getCutForTime(t) {
  for (let i = 0; i < CFG.cuts.length; i++) {
    const c = CFG.cuts[i];
    if (t >= c.startSec && (t < c.endSec || i === CFG.cuts.length - 1)) {
      return c;
    }
  }
  return CFG.cuts[CFG.cuts.length - 1];
}

function drawCutVisual(cut, t) {
  const frames = loadedAssets.get(cut.id) || [];
  if (!frames.length) return;

  const localT = Math.max(0, t - cut.startSec);
  const dur = Math.max(0.4, cut.endSec - cut.startSec);
  const u = clamp(localT / dur, 0, 1);

  let img = frames[0];
  if (cut.kind === 'video_seq' && frames.length > 1) {
    const fps = cut.fps || 24;
    const fIdx = Math.min(frames.length - 1, Math.floor(localT * fps));
    img = frames[fIdx] || frames[0];
  }

  let zoom = 1.04;
  let panX = 0;
  let panY = 0;
  let rot = 0;

  const whip = 1 - easeOutCubic(localT / 0.22);

  if (cut.motion === 'push_in') {
    zoom = 1.03 + easeInOutQuad(u) * 0.12 + whip * 0.07;
    panY = -u * 18;
  } else if (cut.motion === 'pull_out') {
    zoom = 1.15 - easeInOutQuad(u) * 0.11;
    panX = (0.5 - u) * 18;
  } else if (cut.motion === 'pan_up') {
    zoom = 1.08 + u * 0.07;
    panY = 28 - u * 56;
  } else if (cut.motion === 'impact_crack') {
    const shakeAmt = localT < 0.35 ? Math.exp(-localT * 10) * 18 : 0;
    panX = Math.sin(localT * 68) * shakeAmt;
    panY = Math.cos(localT * 54) * shakeAmt * 0.7;
    zoom = 1.02 + easeOutCubic(Math.min(1, localT / 0.35)) * 0.08 + u * 0.06;
    rot = Math.sin(localT * 42) * (shakeAmt * 0.0008);
  } else if (cut.motion === 'xray_scan') {
    zoom = 1.02 + easeInOutQuad(u) * 0.08 + whip * 0.05;
  } else if (cut.motion === 'mri_zoom') {
    const popElapsed = Math.max(0, t - CFG.bubblePopSec);
    const popShake = t >= CFG.bubblePopSec && popElapsed < 0.32 ? Math.exp(-popElapsed * 11) * 14 : 0;
    zoom = 1.03 + easeInOutQuad(u) * 0.18 + (t >= CFG.bubblePopSec ? 0.04 * easeOutCubic(popElapsed / 0.3) : 0);
    panX = Math.sin(popElapsed * 64) * popShake;
    panY = -12 - u * 20 + Math.cos(popElapsed * 52) * popShake * 0.7;
  } else if (cut.motion === 'safe_glow') {
    zoom = 1.03 + easeInOutQuad(u) * 0.09 + whip * 0.05;
    panY = 12 - u * 24;
  }

  drawCoverImage(img, zoom, panX, panY, rot);

  const vig = ctx.createRadialGradient(W * 0.5, H * 0.45, W * 0.25, W * 0.5, H * 0.5, H * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,4,9,0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  const topGrad = ctx.createLinearGradient(0, 0, 0, 380);
  topGrad.addColorStop(0, 'rgba(2,5,12,0.72)');
  topGrad.addColorStop(1, 'rgba(2,5,12,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, 380);

  if (localT < 0.14 && cut.id !== 'cut1_hand_intro') {
    ctx.fillStyle = 'rgba(255,255,255,' + ((1 - localT / 0.14) * 0.22).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}

function drawMotionGraphics(t, cut) {
  const bHook = CFG.beats[0];
  const bQ = CFG.beats[1];
  const bExp = CFG.beats[2];
  const bSci = CFG.beats[3];
  const bFin = CFG.beats[4];

  for (const p of particles) {
    const px = ((p.x + t * p.speed * 0.22) % 1) * W;
    const py = ((1 + p.y - t * p.speed) % 1) * H;
    ctx.fillStyle = 'rgba(186,230,253,' + p.alpha + ')';
    ctx.beginPath();
    ctx.arc(px, py, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---------------- BEAT 0: SCROLL-STOPPING VIRAL HOOK ----------------
  if (t < bQ.startSec) {
    const p = easeOutCubic(t / 0.28);
    ctx.save();
    ctx.translate(W / 2, 270);
    ctx.scale(0.82 + p * 0.18, 0.82 + p * 0.18);
    ctx.globalAlpha = clamp(t / 0.16, 0, 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '900 84px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
    ctx.lineWidth = 16;
    ctx.strokeStyle = 'rgba(0,0,0,0.94)';
    ctx.shadowColor = 'rgba(250,204,21,0.7)';
    ctx.shadowBlur = 22;
    ctx.strokeText('RUKO! SUNO!', 0, -52);
    ctx.fillStyle = '#FACC15';
    ctx.fillText('RUKO! SUNO!', 0, -52);

    ctx.font = '900 66px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 14;
    ctx.strokeText('UNGLI CHATKHATE HO?', 0, 44);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('UNGLI CHATKHATE HO?', 0, 44);
    ctx.restore();
  }

  // ---------------- BEAT 1: ARTHRITIS QUESTION + MACRO JOINT SHOCKWAVE ----------------
  if (t >= bQ.startSec && t < bExp.startSec) {
    const loc = t - bQ.startSec;
    const p = easeOutCubic(loc / 0.30);
    ctx.save();
    ctx.translate(W / 2, 260);
    ctx.scale(0.86 + p * 0.14, 0.86 + p * 0.14);
    ctx.globalAlpha = clamp(loc / 0.18, 0, 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '900 72px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(0,0,0,0.92)';
    ctx.strokeText('UNGLI CHATKHANA', 0, -44);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('UNGLI CHATKHANA', 0, -44);

    ctx.font = '900 84px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
    ctx.strokeText('= ARTHRITIS?!', 0, 48);
    ctx.shadowColor = 'rgba(239,68,68,0.85)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#FB7185';
    ctx.fillText('= ARTHRITIS?!', 0, 48);
    ctx.restore();
  }

  if (t >= CFG.crackSec && t < bExp.startSec) {
    const k = clamp((t - CFG.crackSec) / 0.8, 0, 1);
    ctx.save();
    ctx.strokeStyle = 'rgba(251,191,36,' + (1 - k) * 0.92 + ')';
    ctx.lineWidth = 12 * (1 - k) + 2;
    ctx.beginPath();
    ctx.arc(W * 0.44, H * 0.50, 40 + k * 360, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(244,63,94,' + (1 - k) * 0.78 + ')';
    ctx.lineWidth = 6 * (1 - k) + 1;
    ctx.beginPath();
    ctx.arc(W * 0.44, H * 0.50, 20 + k * 480, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ---------------- BEAT 2: 60-YEAR EXPERIMENT (ZERO TOP TIMELINE BAR!) ----------------
  if (t >= bExp.startSec && t < bSci.startSec) {
    const loc = t - bExp.startSec;
    const p = easeOutCubic(loc / 0.35);

    ctx.save();
    ctx.globalAlpha = p;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '900 62px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
    ctx.lineWidth = 13;
    ctx.strokeStyle = 'rgba(0,0,0,0.92)';
    ctx.strokeText('60 SAAL KA EXPERIMENT', W / 2, 230);
    ctx.fillStyle = '#FACC15';
    ctx.fillText('60 SAAL KA EXPERIMENT', W / 2, 230);

    if (cut.id === 'cut4_doctor_live') {
      const sp = easeOutCubic((t - cut.startSec) / 0.28);
      ctx.globalAlpha = sp;
      ctx.fillStyle = 'rgba(153,27,27,0.88)';
      ctx.strokeStyle = '#F87171';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(68, 1200, 440, 86, 12);
      ctx.fill();
      ctx.stroke();
      ctx.font = '900 32px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('BAAYAN: ROZ CRACK', 288, 1245);

      ctx.fillStyle = 'rgba(6,78,59,0.88)';
      ctx.strokeStyle = '#34D399';
      ctx.beginPath();
      ctx.roundRect(572, 1200, 440, 86, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ECFDF5';
      ctx.fillText('DAAYAN: 0 CRACKS', 792, 1245);
    }
    ctx.restore();
  }

  // ---------------- BEAT 3A: X-RAY LASER SCAN + 0% ARTHRITIS ----------------
  if (t >= bSci.startSec && t < CFG.mriZoomStartSec) {
    const loc = t - bSci.startSec;

    if (cut.id === 'cut6_xray_hands') {
      const scanU = clamp((t - cut.startSec) / Math.max(0.8, cut.endSec - cut.startSec), 0, 1);
      const scanY = 380 + scanU * 980;
      const beam = ctx.createLinearGradient(0, scanY - 70, 0, scanY + 70);
      beam.addColorStop(0, 'rgba(34,211,238,0)');
      beam.addColorStop(0.5, 'rgba(52,211,153,0.45)');
      beam.addColorStop(1, 'rgba(34,211,238,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(0, scanY - 70, W, 140);

      ctx.strokeStyle = '#6EE7B7';
      ctx.lineWidth = 5;
      ctx.shadowColor = '#10B981';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(60, scanY);
      ctx.lineTo(W - 60, scanY);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    const p = easeOutCubic(loc / 0.35);
    ctx.save();
    ctx.globalAlpha = p;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 70px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(0,0,0,0.92)';
    ctx.strokeText('DONO HAATHON MEIN', W / 2, 200);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('DONO HAATHON MEIN', W / 2, 200);

    ctx.font = '900 84px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
    ctx.strokeText('0% ARTHRITIS!', W / 2, 290);
    ctx.shadowColor = 'rgba(52,211,153,0.85)';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#34D399';
    ctx.fillText('0% ARTHRITIS!', W / 2, 290);
    ctx.restore();
  }

  // ---------------- BEAT 3B: 2015 REAL-TIME MRI GAS CAVITY ----------------
  if (t >= CFG.mriZoomStartSec && t < bFin.startSec) {
    const loc = t - CFG.mriZoomStartSec;
    const p = easeOutCubic(loc / 0.35);

    ctx.save();
    ctx.globalAlpha = p;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 66px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(0,0,0,0.92)';
    ctx.strokeText('2015 REAL-TIME MRI PROOF', W / 2, 210);
    ctx.shadowColor = 'rgba(34,211,238,0.8)';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#38BDF8';
    ctx.fillText('2015 REAL-TIME MRI PROOF', W / 2, 210);
    ctx.restore();

    if (t >= CFG.bubblePopSec) {
      const k = clamp((t - CFG.bubblePopSec) / 0.7, 0, 1);
      const bx = W * 0.50;
      const by = H * 0.49;

      ctx.save();
      ctx.strokeStyle = 'rgba(34,211,238,' + ((1 - k) * 0.92) + ')';
      ctx.lineWidth = 8 * (1 - k) + 2;
      ctx.beginPath();
      ctx.arc(bx, by, 55 + k * 280, 0, Math.PI * 2);
      ctx.stroke();

      const cp = easeOutCubic((t - CFG.bubblePopSec) / 0.35);
      ctx.globalAlpha = cp;
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(bx, by, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx + 12, by - 12);
      ctx.lineTo(bx + 125 * cp, by - 140 * cp);
      ctx.lineTo(bx + 390 * cp, by - 140 * cp);
      ctx.stroke();

      if (cp > 0.35) {
        ctx.textAlign = 'right';
        ctx.font = '900 38px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
        ctx.lineWidth = 9;
        ctx.strokeStyle = 'rgba(0,0,0,0.92)';
        ctx.strokeText('NITROGEN GAS BUBBLE', bx + 420, by - 172);
        ctx.fillStyle = '#67E8F9';
        ctx.fillText('NITROGEN GAS BUBBLE', bx + 420, by - 172);
      }
      ctx.restore();
    }
  }

  // ---------------- BEAT 4: SAFE FINALE + MR MEER OFFICIAL SUBSCRIBE CTA ----------------
  if (t >= bFin.startSec) {
    const loc = t - bFin.startSec;
    const p = easeOutCubic(loc / 0.32);

    ctx.save();
    ctx.globalAlpha = p;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 72px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(0,0,0,0.92)';
    ctx.strokeText('UNGLIYAN', W / 2, 200);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('UNGLIYAN', W / 2, 200);

    ctx.font = '900 84px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
    ctx.strokeText('100% SAFE HAIN!', W / 2, 290);
    ctx.shadowColor = 'rgba(16,185,129,0.85)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#34D399';
    ctx.fillText('100% SAFE HAIN!', W / 2, 290);

    // Prominent Subscribe Call-to-Action for Mr Meer Official
    const ctaAlpha = easeOutCubic(clamp((loc - 0.35) / 0.35, 0, 1));
    ctx.globalAlpha = ctaAlpha;
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 330, 1650, 660, 96, 16);
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 40px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('SUBSCRIBE  ·  ' + CFG.channelName, W / 2, 1699);
    ctx.restore();
  }
}

function drawCleanViralCaptions(t) {
  let activeChunk = null;
  for (const ch of wordEvents) {
    if (t >= ch.start && t <= ch.end) {
      activeChunk = ch;
      break;
    }
  }
  if (!activeChunk) return;

  // ZERO dark rectangular background bar or bottom shade behind captions!
  ctx.save();
  ctx.font = '900 68px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
  ctx.textBaseline = 'middle';

  const gap = 22;
  const wordMetrics = activeChunk.words.map((w) => {
    const label = w.word.toUpperCase();
    return {
      label,
      width: ctx.measureText(label).width,
      active: t >= w.start && t <= w.end + 0.08,
    };
  });
  const totalW =
    wordMetrics.reduce((acc, m) => acc + m.width, 0) + gap * Math.max(0, wordMetrics.length - 1);
  const scaleFactor = totalW > W - 120 ? (W - 120) / totalW : 1.0;

  ctx.translate(W / 2, 1485);
  ctx.scale(scaleFactor, scaleFactor);

  let curX = -totalW / 2;
  for (const m of wordMetrics) {
    const cx = curX + m.width / 2;
    const popScale = m.active ? 1.12 : 1.0;
    ctx.save();
    ctx.translate(cx, 0);
    ctx.scale(popScale, popScale);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 15;
    ctx.strokeStyle = '#000000';
    ctx.shadowColor = 'rgba(0,0,0,0.92)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    ctx.strokeText(m.label, 0, 0);
    ctx.fillStyle = m.active ? '#FACC15' : '#FFFFFF';
    ctx.fillText(m.label, 0, 0);
    ctx.restore();
    curX += m.width + gap;
  }
  ctx.restore();
}

function drawChromeHud() {
  // ZERO top timeline/progress bar per locked Mr Meer Official specification!
  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = '800 30px "Liberation Sans", "DejaVu Sans", sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(0,0,0,0.88)';
  ctx.strokeText(CFG.channelName, W - 46, 68);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(CFG.channelName, W - 46, 68);
  ctx.restore();
}

// High-CTR 1080x1920 Portrait Thumbnail Cover Frame baked into final 0.125s (last 3 frames)
function drawEndPortraitThumbnailFrame() {
  const hookFrames = loadedAssets.get('cut2_knuckle_macro') || [];
  const bgImg = hookFrames[0];

  ctx.fillStyle = '#05070d';
  ctx.fillRect(0, 0, W, H);

  if (bgImg) {
    drawCoverImage(bgImg, 1.12, 0, 20, 0);
  }

  // Deep dramatic contrast framing
  const topH = 385;
  const botH = 320;
  ctx.fillStyle = 'rgba(5,7,13,0.96)';
  ctx.fillRect(0, 0, W, topH);
  ctx.fillStyle = '#FB7185';
  ctx.fillRect(0, topH - 8, W, 8);

  ctx.fillStyle = 'rgba(5,7,13,0.95)';
  ctx.fillRect(0, H - botH, W, botH);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, H - botH, W, 8);

  // Glowing target ring around joint
  ctx.save();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 9;
  ctx.shadowColor = 'rgba(250,204,21,0.9)';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(W * 0.44, H * 0.51, 165, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '900 84px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('UNGLI CHATKHANA', W / 2, 130);

  ctx.font = '900 94px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
  ctx.fillStyle = '#FB7185';
  ctx.fillText('ARTHRITIS HOTA HAI?!', W / 2, 265);

  ctx.font = '900 70px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
  ctx.fillStyle = '#FACC15';
  ctx.fillText('60 SAAL KA SHOCKING SACH!', W / 2, H - botH + 115);

  ctx.font = '800 38px "Liberation Sans", "DejaVu Sans", sans-serif';
  ctx.fillStyle = '#E2E8F0';
  ctx.fillText(CFG.channelName + '  ·  SUBSCRIBE', W / 2, H - 86);
  ctx.restore();
}

window.renderFrameJpeg = function renderFrameJpeg(sec) {
  const t = clamp(sec, 0, CFG.totalDurationSec);
  ctx.clearRect(0, 0, W, H);

  if (t >= CFG.thumbnailStartSec) {
    drawEndPortraitThumbnailFrame();
  } else {
    ctx.fillStyle = '#04060b';
    ctx.fillRect(0, 0, W, H);

    const cut = getCutForTime(t);
    drawCutVisual(cut, t);
    drawMotionGraphics(t, cut);
    drawCleanViralCaptions(t);
    drawChromeHud();

    ctx.globalAlpha = 0.22;
    ctx.drawImage(grainCanvas, 0, 0, W, H);
    ctx.globalAlpha = 1.0;
  }

  const dataUrl = canvas.toDataURL('image/jpeg', 0.91);
  return dataUrl.split(',')[1];
};

preloadAll().then(() => {
  window.__STAGE_READY__ = true;
}).catch((err) => {
  console.error(err);
  window.__STAGE_ERROR__ = err.message;
});
</script>
</body>
</html>`;
}
