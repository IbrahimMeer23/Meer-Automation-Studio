export interface AirparkBeatTiming {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface AirparkCutWindow {
  id: string;
  startSec: number;
  endSec: number;
  kind: 'video_seq' | 'image';
  assetBase: string;
  frameCount?: number;
  fps?: number;
  motion: 'push_in' | 'pull_out' | 'impact_crack' | 'radar_scan' | 'cruise_glide' | 'safe_glow';
}

export interface AirparkTimelineConfig {
  totalDurationSec: number;
  thumbnailStartSec: number;
  hookRevealSec: number;
  hangarRevealSec: number;
  streetPlateSec: number;
  signsPlateSec: number;
  cockpitPlateSec: number;
  runwayCutSec: number;
  freedomPlateSec: number;
  beats: AirparkBeatTiming[];
  cuts: AirparkCutWindow[];
  channelName: string;
  channelHandle: string;
}

export function buildAirparkStageHtml(config: AirparkTimelineConfig): string {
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
    background: #04070e;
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

// Word-by-word Roman Urdu caption chunks (NO dark shade box, NO top clutter)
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

// Subtle cinema film grain
const grainCanvas = document.createElement('canvas');
grainCanvas.width = 270;
grainCanvas.height = 480;
const gCtx = grainCanvas.getContext('2d');
const gImg = gCtx.createImageData(270, 480);
for (let i = 0; i < gImg.data.length; i += 4) {
  const v = 122 + Math.floor((Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1) * 28);
  gImg.data[i] = v;
  gImg.data[i + 1] = v;
  gImg.data[i + 2] = v;
  gImg.data[i + 3] = 11;
}
gCtx.putImageData(gImg, 0, 0);

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
function easeOutCubic(x) {
  const u = clamp(x, 0, 1);
  return 1 - Math.pow(1 - u, 3);
}
function easeOutBack(x) {
  const u = clamp(x, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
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
  const whip = 1 - easeOutCubic(localT / 0.20);

  if (cut.motion === 'push_in') {
    zoom = 1.03 + easeInOutQuad(u) * 0.13 + whip * 0.06;
    panY = -u * 18;
  } else if (cut.motion === 'pull_out') {
    zoom = 1.15 - easeInOutQuad(u) * 0.11;
    panX = (0.5 - u) * 20;
  } else if (cut.motion === 'impact_crack') {
    const shakeAmt = localT < 0.34 ? Math.exp(-localT * 11) * 16 : 0;
    panX = Math.sin(localT * 64) * shakeAmt;
    panY = Math.cos(localT * 50) * shakeAmt * 0.7;
    zoom = 1.02 + easeOutCubic(Math.min(1, localT / 0.32)) * 0.08 + u * 0.07;
    rot = Math.sin(localT * 38) * (shakeAmt * 0.0007);
  } else if (cut.motion === 'radar_scan') {
    zoom = 1.04 + easeInOutQuad(u) * 0.11 + whip * 0.05;
    panY = 8 - u * 16;
  } else if (cut.motion === 'cruise_glide') {
    zoom = 1.06 + easeInOutQuad(u) * 0.10;
    panX = (u - 0.5) * 32;
    panY = -12 + u * 18;
  } else if (cut.motion === 'safe_glow') {
    zoom = 1.03 + easeInOutQuad(u) * 0.09 + whip * 0.05;
    panY = 10 - u * 20;
  }

  drawCoverImage(img, zoom, panX, panY, rot);

  // Subtle edge vignette only (keeps top 100% open and breathable!)
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, W * 0.30, W * 0.5, H * 0.5, H * 0.76);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,5,12,0.50)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  if (localT < 0.11 && cut.id !== 'cut1_real_taxi_plane') {
    ctx.fillStyle = 'rgba(255,255,255,' + ((1 - localT / 0.11) * 0.14).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}

function drawKineticText(text, x, y, size, fillColor, glowColor, scale, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.font = '900 ' + size + 'px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
  ctx.lineWidth = Math.max(10, Math.round(size * 0.22));
  ctx.strokeStyle = 'rgba(0,0,0,0.92)';
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 18;
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = fillColor;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

// Targeted middle-frame kinetic text & vector motion graphics ONLY for key important facts
function drawTargetedGraphicMotions(t) {
  const b0 = CFG.beats[0];
  const b1 = CFG.beats[1];
  const b2 = CFG.beats[2];
  const b3 = CFG.beats[3];
  const b4 = CFG.beats[4];
  const b6 = CFG.beats[6];

  // 1) HOOK IMPACT SHOCKWAVE RING (first 0.9s after hookRevealSec)
  if (t >= CFG.hookRevealSec && t < CFG.hookRevealSec + 0.95) {
    const k = clamp((t - CFG.hookRevealSec) / 0.95, 0, 1);
    ctx.save();
    ctx.strokeStyle = 'rgba(250,204,21,' + ((1 - k) * 0.90) + ')';
    ctx.lineWidth = 10 * (1 - k) + 2;
    ctx.beginPath();
    ctx.arc(W * 0.50, H * 0.50, 44 + k * 340, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 2) CAMERON AIRPARK GPS TARGET LOCK-ON (middle-upper zone ~2.3s window in Beat 1)
  const locStart = b1.startSec + 0.35;
  const locEnd = b2.startSec - 0.15;
  if (t >= locStart && t <= locEnd) {
    const uIn = easeOutBack(clamp((t - locStart) / 0.38, 0, 1));
    const uOut = t > locEnd - 0.32 ? clamp((locEnd - t) / 0.32, 0, 1) : 1;
    const alpha = uOut;
    const pulse = 1 + Math.sin((t - locStart) * 7) * 0.05;

    // Animated radar lock circle + rotating ticks around the airpark
    ctx.save();
    ctx.globalAlpha = alpha * 0.92;
    ctx.translate(W * 0.50, H * 0.45);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 4;
    ctx.setLineDash([28, 16]);
    ctx.save();
    ctx.rotate((t - locStart) * 1.1);
    ctx.beginPath();
    ctx.arc(0, 0, 145 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-180, 0); ctx.lineTo(-155, 0);
    ctx.moveTo(155, 0); ctx.lineTo(180, 0);
    ctx.moveTo(0, -180); ctx.lineTo(0, -155);
    ctx.moveTo(0, 155); ctx.lineTo(0, 180);
    ctx.stroke();
    ctx.restore();

    // Kinetic Location Label sliding cleanly in the middle
    const slideY = H * 0.57 + (1 - uIn) * 32;
    drawKineticText('CAMERON AIRPARK, CALIFORNIA', W / 2, slideY, 52, '#38BDF8', 'rgba(56,189,248,0.8)', 0.92 + uIn * 0.08, alpha);
  }

  // 3) 100 FT WIDE TAXIWAY ANIMATED MEASUREMENT RULER (Beat 2 key highlight)
  const wStart = CFG.streetPlateSec;
  const wEnd = b3.startSec - 0.15;
  if (t >= wStart && t <= wEnd) {
    const loc = t - wStart;
    const span = easeOutCubic(clamp(loc / 0.45, 0, 1));
    const uOut = t > wEnd - 0.30 ? clamp((wEnd - t) / 0.30, 0, 1) : 1;
    const halfSpan = 370 * span;
    const ry = 885;

    ctx.save();
    ctx.globalAlpha = uOut;
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 6;
    ctx.shadowColor = 'rgba(250,204,21,0.8)';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(W / 2 - halfSpan, ry);
    ctx.lineTo(W / 2 + halfSpan, ry);
    // End vertical tick brackets
    ctx.moveTo(W / 2 - halfSpan, ry - 26);
    ctx.lineTo(W / 2 - halfSpan, ry + 26);
    ctx.moveTo(W / 2 + halfSpan, ry - 26);
    ctx.lineTo(W / 2 + halfSpan, ry + 26);
    // Arrowheads
    if (span > 0.35) {
      ctx.moveTo(W / 2 - halfSpan + 24, ry - 16);
      ctx.lineTo(W / 2 - halfSpan, ry);
      ctx.lineTo(W / 2 - halfSpan + 24, ry + 16);
      ctx.moveTo(W / 2 + halfSpan - 24, ry - 16);
      ctx.lineTo(W / 2 + halfSpan, ry);
      ctx.lineTo(W / 2 + halfSpan - 24, ry + 16);
    }
    ctx.stroke();
    ctx.restore();

    const pop = easeOutBack(clamp((loc - 0.10) / 0.32, 0, 1));
    drawKineticText('100 FT WIDE ROAD', W / 2, ry - 54, 62, '#FACC15', 'rgba(250,204,21,0.85)', 0.85 + pop * 0.15, uOut);
  }

  // 4) LOW STREET SIGNS WING-CLEARANCE SCAN GRAPHIC MOTION (Beat 3 key highlight)
  const sStart = CFG.signsPlateSec;
  const sEnd = b4.startSec - 0.15;
  if (t >= sStart && t <= sEnd) {
    const loc = t - sStart;
    const uOut = t > sEnd - 0.30 ? clamp((sEnd - t) / 0.30, 0, 1) : 1;
    const sweep = clamp(loc / Math.max(0.8, sEnd - sStart), 0, 1);
    const barFill = easeOutCubic(clamp(loc / 0.40, 0, 1));

    // Vertical laser scan beam + glowing height indicator
    const scanX = 160 + sweep * 760;
    ctx.save();
    ctx.globalAlpha = uOut * 0.85;
    const grad = ctx.createLinearGradient(scanX - 45, 0, scanX + 45, 0);
    grad.addColorStop(0, 'rgba(251,146,60,0)');
    grad.addColorStop(0.5, 'rgba(251,146,60,0.42)');
    grad.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(scanX - 45, 620, 90, 480);
    ctx.strokeStyle = '#FB923C';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(scanX, 620);
    ctx.lineTo(scanX, 1100);
    ctx.stroke();
    ctx.restore();

    drawKineticText('LOW SIGNS < 3 FT', W / 2, 860, 58, '#FB923C', 'rgba(251,146,60,0.85)', 0.86 + barFill * 0.14, uOut);
  }

  // 5) GARAGE -> RUNWAY 24 ANIMATED FLIGHT PATH GRAPHIC MOTION (Beat 4 commute)
  const fStart = b4.startSec + 0.30;
  const fEnd = b4.endSec - 0.15;
  if (t >= fStart && t <= fEnd) {
    const loc = t - fStart;
    const pathU = easeInOutQuad(clamp(loc / 1.4, 0, 1));
    const uOut = t > fEnd - 0.28 ? clamp((fEnd - t) / 0.28, 0, 1) : 1;
    const py = 930;
    const x1 = 210;
    const x2 = 870;
    const planeX = x1 + (x2 - x1) * pathU;

    ctx.save();
    ctx.globalAlpha = uOut;
    // Dotted track
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 5;
    ctx.setLineDash([14, 14]);
    ctx.beginPath();
    ctx.moveTo(x1, py);
    ctx.lineTo(x2, py);
    ctx.stroke();

    // Glowing green progress line
    ctx.setLineDash([]);
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 7;
    ctx.shadowColor = 'rgba(74,222,128,0.9)';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(x1, py);
    ctx.lineTo(planeX, py);
    ctx.stroke();

    // Nodes
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(x1, py, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath(); ctx.arc(x2, py, 13, 0, Math.PI * 2); ctx.fill();

    // Sleek animated vector jet/plane arrow at planeX
    ctx.translate(planeX, py);
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(-14, -18);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-14, 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    drawKineticText('GARAGE  TO  RUNWAY 24', W / 2, py - 58, 52, '#4ADE80', 'rgba(74,222,128,0.85)', 1.0, uOut);
  }

  // 6) CLOSING COMMENT QUESTION + ANIMATED SUBSCRIBE BUTTON (Beat 6)
  if (t >= b6.startSec) {
    const loc = t - b6.startSec;
    const pop = easeOutBack(clamp(loc / 0.38, 0, 1));
    const pulse = 1 + Math.sin(loc * 6) * 0.025;

    // Kinetic mid-screen interactive poll prompt
    drawKineticText('CAR YA APNA JAHAZ? 👇', W / 2, 1190, 62, '#FACC15', 'rgba(250,204,21,0.85)', 0.85 + pop * 0.15, clamp(loc / 0.2, 0, 1));

    const ctaAlpha = easeOutCubic(clamp((loc - 0.30) / 0.32, 0, 1));
    ctx.save();
    ctx.translate(W / 2, 1698);
    ctx.scale(pulse, pulse);
    ctx.globalAlpha = ctaAlpha;
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-330, -48, 660, 96, 16);
    ctx.fill();
    ctx.stroke();
    ctx.font = '900 40px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('SUBSCRIBE  ·  ' + CFG.channelName, 0, 1);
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
  // ZERO top timeline bar & ZERO top clutter! Only subtle clean channel watermark
  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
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
  const streetFrames = loadedAssets.get('cut5_cameron_street_cessna') || loadedAssets.get('cut2_airpark_aerial_plate') || [];
  const bgImg = streetFrames[0];

  ctx.fillStyle = '#05070d';
  ctx.fillRect(0, 0, W, H);
  if (bgImg) {
    drawCoverImage(bgImg, 1.08, 0, 15, 0);
  }

  const topH = 385;
  const botH = 320;
  ctx.fillStyle = 'rgba(5,7,13,0.96)';
  ctx.fillRect(0, 0, W, topH);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, topH - 8, W, 8);

  ctx.fillStyle = 'rgba(5,7,13,0.95)';
  ctx.fillRect(0, H - botH, W, botH);
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(0, H - botH, W, 8);

  // Glowing yellow spotlight ring on the private plane taxiing down the residential street
  ctx.save();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 9;
  ctx.shadowColor = 'rgba(250,204,21,0.92)';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(W * 0.50, H * 0.54, 185, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '900 72px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('GAON JAHAN HAR GHAR', W / 2, 130);

  ctx.font = '900 94px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
  ctx.fillStyle = '#FACC15';
  ctx.fillText('APNA JAHAZ HAI?!', W / 2, 265);

  ctx.font = '900 66px "Liberation Sans Narrow", "DejaVu Sans", sans-serif';
  ctx.fillStyle = '#38BDF8';
  ctx.fillText('100 FT WIDE TAXIWAY ROADS!', W / 2, H - botH + 115);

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
    ctx.fillStyle = '#04070e';
    ctx.fillRect(0, 0, W, H);

    const cut = getCutForTime(t);
    drawCutVisual(cut, t);
    drawTargetedGraphicMotions(t);
    drawCleanViralCaptions(t);
    drawChromeHud();

    ctx.globalAlpha = 0.16;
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
