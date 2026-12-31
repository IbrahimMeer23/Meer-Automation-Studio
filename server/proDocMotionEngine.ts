import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { runCmd } from './media.ts';

let sharedBrowser: Browser | null = null;
async function getMotionBrowser(): Promise<Browser> {
  if (sharedBrowser && sharedBrowser.isConnected()) return sharedBrowser;
  const knownExec = '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
  const linkExec = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
  const executablePath = fsSync.existsSync(knownExec)
    ? knownExec
    : fsSync.existsSync(linkExec)
    ? linkExec
    : undefined;
  sharedBrowser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });
  return sharedBrowser;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * HyperFrames-inspired deterministic HTML/CSS -> PNG -> FFmpeg zoom/vignette card renderer
 * with spring curves, staggered keyframes, tactile paper-grid texture & film grain.
 */
async function renderHtmlFramesToMp4(params: {
  htmlBuilder: (tSec: number, durSec: number) => string;
  durationSec: number;
  fps?: number;
  w: number;
  h: number;
  outMp4: string;
}): Promise<void> {
  const fps = params.fps ?? 18; // Vox-inspired tactile 18fps crisp cadence converted cleanly to 30fps stream
  const totalFrames = Math.max(12, Math.round(params.durationSec * fps));
  const frameDir = `${params.outMp4}_frames`;
  await fs.mkdir(frameDir, { recursive: true });

  const browser = await getMotionBrowser();
  const page = await browser.newPage({ viewport: { width: params.w, height: params.h } });

  try {
    for (let f = 0; f < totalFrames; f++) {
      const tSec = f / fps;
      const html = params.htmlBuilder(tSec, params.durationSec);
      await page.setContent(html, { waitUntil: 'domcontentloaded' });
      const framePath = path.join(frameDir, `f_${String(f).padStart(4, '0')}.png`);
      await page.screenshot({ path: framePath, type: 'png' });
    }
  } finally {
    await page.close();
  }

  await runCmd(
    'ffmpeg',
    [
      '-y',
      '-framerate',
      String(fps),
      '-i',
      path.join(frameDir, 'f_%04d.png'),
      '-vf',
      `fps=30,scale=${params.w}:${params.h},format=yuv420p`,
      '-t',
      params.durationSec.toFixed(2),
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '20',
      params.outMp4,
    ],
    90000
  );

  await fs.rm(frameDir, { recursive: true, force: true }).catch(() => {});
}

function springOut(t: number, delay = 0, duration = 0.42): number {
  const x = Math.max(0, Math.min(1, (t - delay) / duration));
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  // Back-out spring curve (natural documentary snap, never linear)
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeOutExpo(t: number, delay = 0, duration = 0.45): number {
  const x = Math.max(0, Math.min(1, (t - delay) / duration));
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

const PAPER_NOISE_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/></filter><rect width='180' height='180' filter='url(%23n)' opacity='0.18'/></svg>";

export async function renderProTransitionCardVideo(params: {
  prefix: string;
  indexNum: number;
  headline: string;
  accentHex: string;
  w: number;
  h: number;
  outMp4: string;
}): Promise<void> {
  const { prefix, indexNum, headline, accentHex, w, h, outMp4 } = params;
  const numStr = String(indexNum).padStart(2, '0');
  const dur = 1.6;
  const isPortrait = h > w;

  await renderHtmlFramesToMp4({
    durationSec: dur,
    fps: 18,
    w,
    h,
    outMp4,
    htmlBuilder: (t) => {
      const pBadge = springOut(t, 0.04, 0.36);
      const pTitle = springOut(t, 0.14, 0.42);
      const pHighlight = easeOutExpo(t, 0.28, 0.48);
      const fadeOut = t > dur - 0.22 ? Math.max(0, (dur - t) / 0.22) : 1;
      const driftX = Math.sin(t * 2.2) * 8;
      const scaleBg = 1 + (t / dur) * 0.045;

      return `<!DOCTYPE html><html><body style="margin:0;width:${w}px;height:${h}px;overflow:hidden;background:#070B13;font-family:'DejaVu Sans',system-ui,sans-serif;color:#fff;position:relative;">
        <div style="position:absolute;inset:-40px;background:radial-gradient(circle at 50% 42%, ${accentHex}28 0%, #0B1220 48%, #04060B 100%);transform:scale(${scaleBg.toFixed(4)}) translateX(${driftX.toFixed(1)}px);"></div>
        <div style="position:absolute;inset:0;background-image:linear-gradient(rgba(148,163,184,0.06) 1px,transparent 1px),linear-gradient(90deg,rgba(148,163,184,0.06) 1px,transparent 1px);background-size:48px 48px;"></div>
        <div style="position:absolute;inset:0;background-image:url(&quot;${PAPER_NOISE_SVG}&quot;);mix-blend-mode:overlay;opacity:0.55;"></div>
        <div style="position:absolute;inset:0;box-shadow:inset 0 0 ${Math.round(w * 0.18)}px rgba(0,0,0,0.88);"></div>

        <div style="position:relative;z-index:2;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:${isPortrait ? '64px' : '80px'};text-align:center;opacity:${fadeOut.toFixed(3)};">
          <div style="transform:translateY(${((1 - pBadge) * 28).toFixed(1)}px) scale(${(0.86 + pBadge * 0.14).toFixed(3)});opacity:${Math.min(1, pBadge * 1.4).toFixed(3)};display:inline-flex;align-items:center;gap:14px;border:2px solid ${accentHex};background:rgba(11,15,23,0.9);padding:10px 26px;border-radius:10px;letter-spacing:4px;font-weight:800;font-size:${isPortrait ? 28 : 30}px;color:${accentHex};text-transform:uppercase;box-shadow:0 16px 40px rgba(0,0,0,0.5);">
            <span>${escapeHtml(prefix)}</span>
            <span style="background:${accentHex};color:#05070B;padding:2px 12px;border-radius:6px;">${numStr}</span>
          </div>

          <div style="position:relative;margin-top:${isPortrait ? 38 : 34}px;max-width:${Math.round(w * 0.84)}px;transform:translateY(${((1 - pTitle) * 34).toFixed(1)}px);opacity:${Math.min(1, pTitle * 1.3).toFixed(3)};">
            <div style="position:absolute;left:50%;bottom:4px;transform:translateX(-50%);height:${isPortrait ? 18 : 22}px;width:${Math.round(pHighlight * 96)}%;background:${accentHex};opacity:0.32;border-radius:4px;"></div>
            <div style="position:relative;font-size:${isPortrait ? 48 : 60}px;font-weight:900;line-height:1.18;letter-spacing:-0.5px;text-shadow:0 8px 28px rgba(0,0,0,0.85);">
              ${escapeHtml(headline)}
            </div>
          </div>

          <div style="margin-top:${isPortrait ? 46 : 40}px;width:${Math.round(pHighlight * (isPortrait ? 260 : 340))}px;height:4px;background:linear-gradient(90deg,transparent,${accentHex},transparent);border-radius:99px;"></div>
          <div style="margin-top:20px;font-size:${isPortrait ? 18 : 20}px;letter-spacing:5px;font-weight:700;color:#94A3B8;opacity:${Math.min(1, pHighlight).toFixed(3)};">
            MR MEER OFFICIAL · DOCUMENTARY
          </div>
        </div>
      </body></html>`;
    },
  });
}

/**
 * Vox / Johnny Harris / Dhruv Rathee Newspaper/Evidence Highlighter Card
 * Sweeps a bright yellow/amber marker across a real quote or key investigative figure.
 */
export async function renderHighlighterProofCardVideo(params: {
  sourceTag: string;
  headline: string;
  highlightPhrase: string;
  statBadge?: string;
  accentHex: string;
  durationSec?: number;
  w: number;
  h: number;
  outMp4: string;
}): Promise<void> {
  const dur = Math.max(2.2, Math.min(3.4, params.durationSec ?? 2.8));
  const { sourceTag, headline, highlightPhrase, statBadge, accentHex, w, h, outMp4 } = params;
  const isPortrait = h > w;

  await renderHtmlFramesToMp4({
    durationSec: dur,
    fps: 16,
    w,
    h,
    outMp4,
    htmlBuilder: (t) => {
      const pCard = springOut(t, 0.05, 0.42);
      const pSweep = easeOutExpo(t, 0.35, 0.85);
      const pStamp = springOut(t, 0.72, 0.35);
      const tilt = -1.6 + Math.sin(t * 1.6) * 0.55;
      const driftY = Math.cos(t * 1.4) * 5;

      return `<!DOCTYPE html><html><body style="margin:0;width:${w}px;height:${h}px;overflow:hidden;background:#080B12;font-family:'DejaVu Sans',system-ui,sans-serif;position:relative;">
        <div style="position:absolute;inset:0;background:radial-gradient(circle at 30% 25%,#1E293B 0%,#090D16 62%,#030508 100%);"></div>
        <div style="position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.04) 1px,transparent 1px);background-size:36px 36px;"></div>
        <div style="position:absolute;inset:0;background-image:url(&quot;${PAPER_NOISE_SVG}&quot;);opacity:0.45;"></div>

        <div style="position:relative;z-index:2;height:100%;display:flex;align-items:center;justify-content:center;padding:${isPortrait ? '36px' : '72px'};">
          <div style="width:${isPortrait ? '92%' : '82%'};background:#F6F1E6;color:#111827;border-radius:12px;padding:${isPortrait ? '42px 34px' : '48px 58px'};box-shadow:0 32px 80px rgba(0,0,0,0.72),inset 0 0 60px rgba(180,155,110,0.18);border:2px solid #D6CBB8;transform:translateY(${((1 - pCard) * 44 + driftY).toFixed(1)}px) rotate(${tilt.toFixed(2)}deg) scale(${(0.92 + pCard * 0.08).toFixed(3)});opacity:${Math.min(1, pCard * 1.4).toFixed(3)};position:relative;">
            <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #CBD5E1;padding-bottom:14px;margin-bottom:24px;">
              <span style="font-size:${isPortrait ? 18 : 20}px;font-weight:800;letter-spacing:2.5px;color:#B91C1C;text-transform:uppercase;">
                ${escapeHtml(sourceTag || 'VERIFIED ARCHIVE · PROOF')}
              </span>
              ${
                statBadge
                  ? `<span style="background:#111827;color:#FACC15;padding:6px 14px;border-radius:6px;font-size:${isPortrait ? 18 : 20}px;font-weight:900;transform:scale(${(0.75 + pStamp * 0.25).toFixed(3)});opacity:${Math.min(1, pStamp * 1.4).toFixed(3)};">${escapeHtml(statBadge)}</span>`
                  : ''
              }
            </div>

            <div style="font-size:${isPortrait ? 32 : 40}px;font-weight:900;line-height:1.22;color:#0F172A;margin-bottom:22px;">
              ${escapeHtml(headline)}
            </div>

            <div style="position:relative;display:inline-block;padding:10px 14px;font-size:${isPortrait ? 28 : 34}px;font-weight:800;line-height:1.35;color:#111827;">
              <div style="position:absolute;left:0;top:4px;bottom:4px;width:${Math.round(pSweep * 100)}%;background:linear-gradient(90deg,#FDE047,#FACC15);opacity:0.86;border-radius:4px;z-index:0;"></div>
              <span style="position:relative;z-index:1;">${escapeHtml(highlightPhrase)}</span>
            </div>

            <div style="margin-top:26px;display:flex;align-items:center;justify-content:space-between;font-size:16px;font-weight:700;color:#475569;">
              <span>MR MEER OFFICIAL · INVESTIGATION</span>
              <span style="color:${accentHex};">● FACT VERIFIED</span>
            </div>
          </div>
        </div>
      </body></html>`;
    },
  });
}

/**
 * Generates realistic procedural documentary micro-SFX (paper rustle, shutter snap,
 * mechanical UI tick, deep sub-bass drop, typewriter clack) for beat-synced editing.
 */
export async function generateProDocSfxWav(
  type: 'paper' | 'shutter' | 'tick' | 'bass_drop' | 'typewriter',
  outPath: string
): Promise<void> {
  const sampleRate = 22050;
  const dur =
    type === 'bass_drop'
      ? 1.15
      : type === 'paper'
      ? 0.42
      : type === 'typewriter'
      ? 0.32
      : type === 'shutter'
      ? 0.18
      : 0.12;
  const totalSamples = Math.ceil(dur * sampleRate);
  const pcm = Buffer.alloc(totalSamples * 2);

  let prevNoise = 0;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const u = t / dur;
    let s = 0;

    if (type === 'paper') {
      const white = Math.random() * 2 - 1;
      const hp = white - prevNoise * 0.72;
      prevNoise = white;
      const crinkle = 0.45 + 0.55 * Math.abs(Math.sin(t * 58));
      const env = Math.sin(Math.PI * u) * Math.exp(-t * 3.2);
      s = hp * 0.34 * crinkle * env;
    } else if (type === 'shutter') {
      const click1 = Math.exp(-t * 95) * Math.sin(2 * Math.PI * 1900 * t);
      const click2 = t > 0.048 ? Math.exp(-(t - 0.048) * 85) * Math.sin(2 * Math.PI * 1450 * t) : 0;
      const burst = (Math.random() * 2 - 1) * Math.exp(-t * 65) * 0.25;
      s = (click1 * 0.45 + click2 * 0.4 + burst) * 0.9;
    } else if (type === 'tick') {
      const env = Math.exp(-t * 75);
      s = (Math.sin(2 * Math.PI * 1350 * t) * 0.42 + Math.sin(2 * Math.PI * 2600 * t) * 0.18) * env;
    } else if (type === 'typewriter') {
      const hit1 = Math.exp(-t * 60) * ((Math.random() * 2 - 1) * 0.25 + Math.sin(2 * Math.PI * 1650 * t) * 0.35);
      const hit2 =
        t > 0.11
          ? Math.exp(-(t - 0.11) * 65) * ((Math.random() * 2 - 1) * 0.22 + Math.sin(2 * Math.PI * 1880 * t) * 0.3)
          : 0;
      s = hit1 + hit2;
    } else if (type === 'bass_drop') {
      const freq = 115 * Math.exp(-t * 2.2) + 34;
      const env = Math.min(1, t * 40) * Math.exp(-t * 2.6);
      s = Math.sin(2 * Math.PI * freq * t) * 0.68 * env;
    }

    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2);
  }

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  await fs.writeFile(outPath, Buffer.concat([header, pcm]));
}
