export interface AnimalRainBeatTiming {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface AnimalRainCutWindow {
  id: string;
  startSec: number;
  endSec: number;
  kind: 'video_seq' | 'image';
  assetBase: string;
  frameCount?: number;
  fps?: number;
  motion: 'push_in' | 'pull_out' | 'impact_crack' | 'xray_scan' | 'vortex_zoom' | 'safe_glow';
}

export interface AnimalRainTimelineConfig {
  totalDurationSec: number;
  thumbnailStartSec: number;
  flashImpactSec: number;
  b1MidSec: number;
  waterspoutRevealSec: number;
  updraftScanSec: number;
  frogCut2Sec: number;
  beats: AnimalRainBeatTiming[];
  cuts: AnimalRainCutWindow[];
  channelName: string;
  channelHandle: string;
}

export function buildAnimalRainStageHtml(config: AnimalRainTimelineConfig): string {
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
    background: #03060c;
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

const loadedAssets = new Map();

function loadImg(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed loading ' + url));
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

// Word-by-word caption timings
const wordEvents = [];
for (const beat of CFG.beats) {
  const rawWords = beat.text.replace(/\\s+/g, ' ').trim().split(' ').filter(Boolean);
  const weights = rawWords.map((w) => Math.max(2, w.replace(/[^a-zA-Z0-9]/g, '').length + 1.5));
  const sumW = weights.reduce((a, b) => a + b, 0) || 1;
  const dur = Math.max(0.4, beat.endSec - beat.startSec - 0.05);
  let cur = beat.startSec;
  const chunkSize = 3;
  const entries = rawWords.map((word, idx) => {
    const wDur = (weights[idx] / sumW) * dur;
    const entry = { word, start: cur, end: cur + wDur, beatId: beat.id };
    cur += wDur;
    return entry;
  });
  for (let i = 0; i < entries.length; i += chunkSize) {
    const slice = entries.slice(i, i + chunkSize);
    wordEvents.push({
      start: slice[0].start,
      end: slice[slice.length - 1].end + 0.06,
      words: slice,
    });
  }
}

// Subtle film grain texture
const grainCanvas = document.createElement('canvas');
grainCanvas.width = 270;
grainCanvas.height = 480;
const gCtx = grainCanvas.getContext('2d');
const gImg = gCtx.createImageData(270, 480);
for (let i = 0; i < gImg.data.length; i += 4) {
  const v = 120 + Math.floor((Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1) * 30);
  gImg.data[i] = v;
  gImg.data[i + 1] = v;
  gImg.data[i + 2] = v;
  gImg.data[i + 3] = 13;
}
gCtx.putImageData(gImg, 0, 0);

// Atmospheric falling rain streaks
const rainDrops = Array.from({ length: 42 }, (_, i) => ({
  x: ((i * 137 + 29) % 100) / 100,
  y: ((i * 251 + 11) % 100) / 100,
  len: 28 + (i % 5) * 14,
  speed: 0.9 + (i % 6) * 0.25,
  alpha: 0.10 + (i % 4) * 0.05,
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
    const rawIdx = Math.floor(localT * fps);
    const fIdx = rawIdx % frames.length;
    img = frames[fIdx] || frames[0];
  }

  let zoom = 1.04;
  let panX = 0;
  let panY = 0;
  let rot = 0;
  const whip = 1 - easeOutCubic(localT / 0.22);

  if (cut.motion === 'push_in') {
    zoom = 1.03 + easeInOutQuad(u) * 0.13 + whip * 0.06;
    panY = -u * 20;
  } else if (cut.motion === 'pull_out') {
    zoom = 1.15 - easeInOutQuad(u) * 0.11;
    panX = (0.5 - u) * 20;
  } else if (cut.motion === 'impact_crack') {
    const shakeAmt = localT < 0.36 ? Math.exp(-localT * 10) * 18 : 0;
    panX = Math.sin(localT * 68) * shakeAmt;
    panY = Math.cos(localT * 54) * shakeAmt * 0.7;
    zoom = 1.02 + easeOutCubic(Math.min(1, localT / 0.35)) * 0.08 + u * 0.07;
    rot = Math.sin(localT * 42) * (shakeAmt * 0.0008);
  } else if (cut.motion === 'vortex_zoom') {
    const shakeAmt = localT < 0.28 ? Math.exp(-localT * 11) * 12 : 0;
    panX = Math.sin(localT * 58) * shakeAmt;
    panY = -10 - u * 24 + Math.cos(localT * 46) * shakeAmt * 0.6;
    zoom = 1.04 + easeInOutQuad(u) * 0.18;
    rot = Math.sin(localT * 1.4) * 0.012;
  } else if (cut.motion === 'xray_scan') {
    zoom = 1.03 + easeInOutQuad(u) * 0.10 + whip * 0.05;
  } else if (cut.motion === 'safe_glow') {
    zoom = 1.03 + easeInOutQuad(u) * 0.09 + whip * 0.05;
    panY = 10 - u * 22;
  }

  drawCoverImage(img, zoom, panX, panY, rot);

  const vig = ctx.createRadialGradient(W * 0.5, H * 0.45, W * 0.24, W * 0.5, H * 0.5, H * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,5,12,0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  const topGrad = ctx.createLinearGradient(0, 0, 0, 390);
  topGrad.addColorStop(0, 'rgba(2,6,14,0.72)');
  topGrad.addColorStop(1, 'rgba(2,6,14,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, 390);

  if (localT < 0.14 && cut.id !== 'cut1_storm_lightning') {
    ctx.fillStyle = 'rgba(224,242,254,' + ((1 - localT / 0.14) * 0.22).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}

function drawHeadline(topText, botText, topColor, botColor, glowColor, alpha, scale) {
  ctx.save();
  ctx.translate(W / 2, 245);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '900 72px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
  ctx.lineWidth = 15;
  ctx.strokeStyle = 'rgba(0,0,0,0.94)';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 14;
  ctx.strokeText(topText, 0, -48);
  ctx.fillStyle = topColor;
  ctx.fillText(topText, 0, -48);

  ctx.font = '900 82px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 22;
  ctx.strokeText(botText, 0, 46);
  ctx.fillStyle = botColor;
  ctx.fillText(botText, 0, 46);
  ctx.restore();
}

function drawMotionGraphics(t, cut) {
  const b0 = CFG.beats[0]; // hook
  const b1 = CFG.beats[1]; // shock
  const b2 = CFG.beats[2]; // honduras
  const b3 = CFG.beats[3]; // waterspout
  const b4 = CFG.beats[4]; // updraft
  const b5 = CFG.beats[5]; // frog drop
  const b6 = CFG.beats[6]; // finale CTA

  // Falling rain streaks atmosphere on stormy beats
  if (t < b6.startSec) {
    ctx.save();
    for (const r of rainDrops) {
      const rx = ((r.x + t * 0.08) % 1) * W;
      const ry = ((r.y + t * r.speed) % 1) * H;
      ctx.strokeStyle = 'rgba(186,230,253,' + r.alpha + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + r.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  // BEAT 0: SCROLL-STOPPING VIRAL HOOK
  if (t < b1.startSec) {
    const p = easeOutCubic(t / 0.28);
    drawHeadline(
      'RUKO! AASMAN SE',
      'MACHLIYAN & MENDAK?!',
      '#FACC15',
      '#FFFFFF',
      'rgba(250,204,21,0.75)',
      clamp(t / 0.16, 0, 1),
      0.84 + p * 0.16
    );
    if (t >= CFG.flashImpactSec) {
      const k = clamp((t - CFG.flashImpactSec) / 0.85, 0, 1);
      ctx.save();
      ctx.strokeStyle = 'rgba(56,189,248,' + ((1 - k) * 0.90) + ')';
      ctx.lineWidth = 10 * (1 - k) + 2;
      ctx.beginPath();
      ctx.arc(W * 0.52, H * 0.52, 45 + k * 340, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // BEAT 1: REAL PHENOMENON SHOCK
  if (t >= b1.startSec && t < b2.startSec) {
    const loc = t - b1.startSec;
    const p = easeOutCubic(loc / 0.30);
    drawHeadline(
      'KOI KAHANI NAHI...',
      '100% REAL ANIMAL RAIN!',
      '#FFFFFF',
      '#38BDF8',
      'rgba(56,189,248,0.85)',
      p,
      0.86 + p * 0.14
    );
  }

  // BEAT 2: HONDURAS (LLUVIA DE PECES)
  if (t >= b2.startSec && t < b3.startSec) {
    const loc = t - b2.startSec;
    const p = easeOutCubic(loc / 0.32);
    drawHeadline(
      'YORO · HONDURAS',
      'HAR SAAL FISH RAIN!',
      '#FACC15',
      '#FFFFFF',
      'rgba(250,204,21,0.75)',
      p,
      0.88 + p * 0.12
    );
    if (cut.id === 'cut5_honduras_street') {
      const cp = easeOutCubic((t - cut.startSec) / 0.35);
      ctx.save();
      ctx.globalAlpha = cp;
      ctx.fillStyle = 'rgba(15,23,42,0.86)';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(140, 1210, 800, 84, 14);
      ctx.fill();
      ctx.stroke();
      ctx.font = '900 34px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FDE047';
      ctx.fillText('LLUVIA DE PECES · HAZARON ZINDA MACHLIYAN', W / 2, 1252);
      ctx.restore();
    }
  }

  // BEAT 3: WATERSPOUT TORNADO SCIENCE
  if (t >= b3.startSec && t < b4.startSec) {
    const loc = t - b3.startSec;
    const p = easeOutCubic(loc / 0.32);
    drawHeadline(
      'ASAL RAAZ KYA HAI?',
      'WATERSPOUT TORNADO!',
      '#FFFFFF',
      '#FB7185',
      'rgba(244,63,94,0.85)',
      p,
      0.86 + p * 0.14
    );
    if (t >= CFG.waterspoutRevealSec) {
      const loc2 = t - CFG.waterspoutRevealSec;
      const pulse = 1 + Math.sin(loc2 * 8) * 0.04;
      ctx.save();
      ctx.strokeStyle = 'rgba(251,113,133,0.85)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(W * 0.50, H * 0.48, 175 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(153,27,27,0.88)';
      ctx.strokeStyle = '#FDA4AF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(210, 1210, 660, 84, 14);
      ctx.fill();
      ctx.stroke();
      ctx.font = '900 34px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('VORTEX SPEED: 160+ KM/H SUCTION', W / 2, 1252);
      ctx.restore();
    }
  }

  // BEAT 4: ATMOSPHERIC UPDRAFT SUCTION SCAN
  if (t >= b4.startSec && t < b5.startSec) {
    const loc = t - b4.startSec;
    const p = easeOutCubic(loc / 0.32);
    drawHeadline(
      'SAMANDAR SE BADAL TAK',
      'UPDRAFT SUCTION!',
      '#FFFFFF',
      '#22D3EE',
      'rgba(34,211,238,0.85)',
      p,
      0.88 + p * 0.12
    );

    if (t >= CFG.updraftScanSec) {
      const scanU = clamp((t - CFG.updraftScanSec) / Math.max(0.8, b5.startSec - CFG.updraftScanSec), 0, 1);
      const scanY = 1320 - scanU * 920; // Bottom sea -> top thundercloud sweep!
      const beam = ctx.createLinearGradient(0, scanY - 70, 0, scanY + 70);
      beam.addColorStop(0, 'rgba(34,211,238,0)');
      beam.addColorStop(0.5, 'rgba(34,211,238,0.45)');
      beam.addColorStop(1, 'rgba(34,211,238,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(0, scanY - 70, W, 140);

      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(60, scanY);
      ctx.lineTo(W - 60, scanY);
      ctx.stroke();
    }
  }

  // BEAT 5: MEELON DOOR FROG & FISH DROP
  if (t >= b5.startSec && t < b6.startSec) {
    const loc = t - b5.startSec;
    const p = easeOutCubic(loc / 0.32);
    drawHeadline(
      'MEELON DOOR ZAMEEN PAR',
      'MENDAK & MACHLI BARISH!',
      '#FFFFFF',
      '#4ADE80',
      'rgba(74,222,128,0.8)',
      p,
      0.88 + p * 0.12
    );
  }

  // BEAT 6: TOPIC COMMENT QUESTION + MR MEER OFFICIAL SUBSCRIBE CTA
  if (t >= b6.startSec) {
    const loc = t - b6.startSec;
    const p = easeOutCubic(loc / 0.32);
    drawHeadline(
      'AISI BARISH HO TOH?',
      'COMMENT MEIN BATAYEIN!',
      '#FFFFFF',
      '#FACC15',
      'rgba(250,204,21,0.85)',
      p,
      0.88 + p * 0.12
    );

    const ctaAlpha = easeOutCubic(clamp((loc - 0.35) / 0.35, 0, 1));
    ctx.save();
    ctx.globalAlpha = ctaAlpha;
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 330, 1650, 660, 96, 16);
    ctx.fill();
    ctx.stroke();
    ctx.font = '900 40px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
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

  // ZERO dark rectangular shade box behind captions!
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
  // ZERO top timeline bar! Only crisp subtle channel watermark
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
  const hookFrames = loadedAssets.get('cut2_fish_rain_hook') || [];
  const bgImg = hookFrames[0];

  ctx.fillStyle = '#05070d';
  ctx.fillRect(0, 0, W, H);
  if (bgImg) {
    drawCoverImage(bgImg, 1.10, 0, 10, 0);
  }

  const topH = 385;
  const botH = 320;
  ctx.fillStyle = 'rgba(5,7,13,0.96)';
  ctx.fillRect(0, 0, W, topH);
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(0, topH - 8, W, 8);

  ctx.fillStyle = 'rgba(5,7,13,0.95)';
  ctx.fillRect(0, H - botH, W, botH);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, H - botH, W, 8);

  // Glowing yellow spotlight circle around falling fish in the sky
  ctx.save();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 9;
  ctx.shadowColor = 'rgba(250,204,21,0.9)';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(W * 0.56, H * 0.51, 175, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '900 74px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('AASMAN SE MACHLIYON', W / 2, 130);

  ctx.font = '900 94px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
  ctx.fillStyle = '#38BDF8';
  ctx.fillText('KI BARISH?!', W / 2, 265);

  ctx.font = '900 66px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
  ctx.fillStyle = '#FACC15';
  ctx.fillText('100% SACHAI · SCIENCE RAAZ!', W / 2, H - botH + 115);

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
    ctx.fillStyle = '#03060c';
    ctx.fillRect(0, 0, W, H);

    const cut = getCutForTime(t);
    drawCutVisual(cut, t);
    drawMotionGraphics(t, cut);
    drawCleanViralCaptions(t);
    drawChromeHud();

    ctx.globalAlpha = 0.20;
    ctx.drawImage(grainCanvas, 0, 0, W, H);
    ctx.globalAlpha = 1.0;
  }

  const dataUrl = canvas.toDataURL('image/jpeg', 0.90);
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
