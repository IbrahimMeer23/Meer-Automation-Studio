import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { build as esbuild } from 'esbuild';
import { chromium, type Browser } from 'playwright';
import { assembleStereoPcmTrack, synthesizeUniformBaritoneWav } from './fakeGuruRenderer.ts';
import { probeMedia, runCmd } from './media.ts';
import { MAYANK_SHORTS_LOCKED_SPEC, MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';

const SW = 1080;
const SH = 1920;
const GL_W = 480;
const GL_H = 854;
const FPS = 20;

const WORK_DIR = path.resolve(process.cwd(), '.work', 'rev2_splice');
const IMAGES_DIR = path.resolve(process.cwd(), 'src', 'assets', 'images');
const BASE_VIDEO = path.resolve(process.cwd(), 'outputs', 'reverse-short-rev1v1.mp4');
const FINAL_VIDEO = path.resolve(process.cwd(), 'outputs', 'reverse-short-rev1v2.mp4');
const FINAL_THUMB = path.resolve(process.cwd(), 'outputs', 'reverse-short-rev1v2-thumb.jpg');
const COVER_SRC = path.join(IMAGES_DIR, 'rev_cover_thumb_1797695906172.jpg');
const PUPPY_SRC = path.join(IMAGES_DIR, 'rev_cta_puppy_1797695908452.jpg');
const CHROME_EXEC = '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';

const BEAT3_TEXT =
  'Purani ya manual car mein tez ghoomte lohe ke gears seedha aapas mein takrate hain — aur tez chingariyon ke saath gearbox tabah ho sakta hai!';
const BEAT4_TEXT =
  'Lekin modern automatic car mein ek smart computer chip aur hydraulic lock reverse ko block kar deta hai — taake aapka engine aur jaan safe rahe!';
const NEW_CTA_TEXT =
  'Sach batao — aap automatic car chalate ho ya manual, aur kya kabhi aapne galti se galat gear lagaya hai? Comment mein batana — aur is pyare se puppy ke liye ek subscribe zaroor kar dena!';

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
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samplesL[i])) * 32767), off);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samplesR[i])) * 32767), off + 2);
    off += 4;
  }
  return fs.writeFile(outPath, buf);
}

async function buildCtaSfx(workDir: string): Promise<Record<string, string>> {
  const SR = 44100;
  const out: Record<string, string> = {};
  const assetsRoot = path.resolve(process.cwd(), MAYANK_SHORTS_LOCKED_SPEC.assetsRoot);

  let seed = 7331;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };
  const make = async (name: string, durSec: number, fn: (t: number, p: number) => [number, number]) => {
    const n = Math.floor(SR * durSec);
    const L = new Float32Array(n);
    const R = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const [lv, rv] = fn(i / SR, i / Math.max(1, n - 1));
      L[i] = lv;
      R[i] = rv;
    }
    const pth = path.join(workDir, `cta_sfx_${name}.wav`);
    await writeStereoWav(L, R, SR, pth);
    out[name] = pth;
  };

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

  for (const key of ['pop', 'ding'] as const) {
    const fname = MAYANK_SHORTS_LOCKED_SPEC.sfxMap[key];
    if (!fname) continue;
    const srcPath = path.join(assetsRoot, 'sfx', fname);
    const normPath = path.join(workDir, `cta_sfx_${key}.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', srcPath, '-af', 'volume=0.88,afade=t=in:st=0:d=0.01', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', normPath]);
    out[key] = normPath;
  }
  return out;
}

function build3dCutawayHtml(params: {
  mode: 'gear_clash_3d' | 'tcu_lock_3d';
  tagText: string;
  tagBg: string;
  tagFg: string;
  spokenText: string;
  capOffsetSec: number;
  capTotalDurSec: number;
  antonFontUri: string;
  grainUri: string;
  bundleJs: string;
}): string {
  const { mode, tagText, tagBg, tagFg, spokenText, capOffsetSec, capTotalDurSec, antonFontUri, grainUri, bundleJs } = params;
  const chunks = buildCaptionChunks(spokenText);

  return `<!DOCTYPE html>
  <html><head><meta charset="utf-8"><style>
    @font-face { font-family:'Anton'; src:url('${antonFontUri}') format('truetype'); }
    *{box-sizing:border-box;margin:0;padding:0;}
    html,body{width:${SW}px;height:${SH}px;overflow:hidden;background:#070a10;font-family:'Inter',system-ui,sans-serif;}
    #stage{position:relative;width:${SW}px;height:${SH}px;overflow:hidden;background:#070a10;}
    #glCanvas{position:absolute;inset:0;width:${SW}px;height:${SH}px;display:block;}
    #vignette{position:absolute;inset:0;z-index:18;pointer-events:none;background:radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 46%, rgba(0,0,0,0.48) 100%), linear-gradient(180deg, rgba(0,0,0,0.46) 0%, rgba(0,0,0,0) 20%, rgba(0,0,0,0) 72%, rgba(0,0,0,0.82) 100%);}
    #grain{position:absolute;inset:0;z-index:22;opacity:0.05;mix-blend-mode:screen;background:url('${grainUri}') repeat;pointer-events:none;}
    #topTag{
      position:absolute;left:50%;top:220px;transform:translateX(-50%);z-index:34;
      font-family:'Anton',Impact,sans-serif;font-size:66px;letter-spacing:2.5px;
      padding:16px 48px;border-radius:18px;white-space:nowrap;
      background:${tagBg};color:${tagFg};
      box-shadow:0 16px 42px rgba(0,0,0,0.72), 0 0 0 3px rgba(255,255,255,0.22) inset;
    }
    #subBadge{
      position:absolute;left:50%;top:322px;transform:translateX(-50%);z-index:34;
      font-family:'Inter',system-ui,sans-serif;font-weight:800;font-size:28px;letter-spacing:4px;
      color:#E2E8F0;text-transform:uppercase;opacity:0.88;
      text-shadow:0 2px 10px rgba(0,0,0,0.95);
    }
    #captionBar{
      position:absolute;left:54px;right:54px;bottom:145px;z-index:40;text-align:center;
      font-family:'Inter',system-ui,sans-serif;font-weight:900;font-size:58px;line-height:1.18;
      letter-spacing:-0.5px;color:#FFFFFF;
      text-shadow:0 4px 18px rgba(0,0,0,0.95), 0 0 6px rgba(0,0,0,0.95), 0 2px 0 #000000;
    }
    .caption-word{display:inline-block;margin:0 8px;}
    .caption-active{color:#FACC15;transform:scale(1.08);}
  </style></head>
  <body>
    <div id="stage">
      <canvas id="glCanvas" width="${GL_W}" height="${GL_H}"></canvas>
      <div id="vignette"></div>
      <div id="grain"></div>
      <div id="topTag">${tagText}</div>
      <div id="captionBar"><span id="captionLine"></span></div>
    </div>
    <script>${bundleJs}</script>
    <script>
      const __mode = ${JSON.stringify(mode)};
      const __chunks = ${JSON.stringify(chunks)};
      const __capOffset = ${capOffsetSec};
      const __capTotal = ${capTotalDurSec};
      function __easeBack(x){ const c1=1.70158, c3=c1+1; return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2); }
      window.__initGearbox3D(__mode, ${GL_W}, ${GL_H});
      window.__setFrameTime = function(t, dur) {
        const pLocal = Math.max(0, Math.min(1, dur > 0 ? t / dur : 0));
        window.__renderGearboxFrame(t, dur);
        const tag = document.getElementById('topTag');
        if (tag) {
          const enter = Math.min(1, pLocal / 0.12);
          const exit = Math.min(1, (1 - pLocal) / 0.08);
          const sc = 0.72 + 0.28 * __easeBack(enter);
          tag.style.opacity = String(Math.min(enter, exit));
          tag.style.transform = 'translateX(-50%) scale(' + sc.toFixed(3) + ')';
        }
        const pCap = Math.max(0, Math.min(1, (__capOffset + t) / __capTotal));
        const cap = document.getElementById('captionLine');
        if (cap && __chunks.length > 0) {
          let active = __chunks[__chunks.length - 1];
          for (const ch of __chunks) { if (pCap >= ch.startFrac && pCap <= ch.endFrac) { active = ch; break; } }
          const words = active.text.split(' ');
          const lp = Math.max(0, Math.min(1, (pCap - active.startFrac) / Math.max(0.01, active.endFrac - active.startFrac)));
          const focusIdx = Math.min(words.length - 1, Math.floor(lp * words.length));
          cap.innerHTML = words.map((w, i) => '<span class="caption-word ' + (i === focusIdx ? 'caption-active' : '') + '">' + w + '</span>').join(' ');
        }
      };
    </script>
  </body></html>`;
}

function buildPuppyCtaHtml(params: {
  imageUri: string;
  antonFontUri: string;
  grainUri: string;
  spokenText: string;
}): string {
  const { imageUri, antonFontUri, grainUri, spokenText } = params;
  const chunks = buildCaptionChunks(spokenText);

  return `<!DOCTYPE html>
  <html><head><meta charset="utf-8"><style>
    @font-face { font-family:'Anton'; src:url('${antonFontUri}') format('truetype'); }
    *{box-sizing:border-box;margin:0;padding:0;}
    html,body{width:${SW}px;height:${SH}px;overflow:hidden;background:#07090e;font-family:'Inter',system-ui,sans-serif;}
    #stage{position:relative;width:${SW}px;height:${SH}px;overflow:hidden;background:#07090e;}
    #bgWrap{position:absolute;inset:-40px;transform-origin:50% 50%;}
    #bgImg{width:100%;height:100%;object-fit:cover;display:block;}
    #fxCanvas{position:absolute;inset:0;width:${SW}px;height:${SH}px;z-index:16;pointer-events:none;}
    #vignette{position:absolute;inset:0;z-index:18;pointer-events:none;background:radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 48%, rgba(0,0,0,0.48) 100%), linear-gradient(180deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0) 20%, rgba(0,0,0,0) 74%, rgba(0,0,0,0.78) 100%);}
    #grain{position:absolute;inset:0;z-index:22;opacity:0.05;mix-blend-mode:screen;background:url('${grainUri}') repeat;pointer-events:none;}
    #captionBar{
      position:absolute;left:54px;right:54px;bottom:145px;z-index:40;text-align:center;
      font-family:'Inter',system-ui,sans-serif;font-weight:900;font-size:58px;line-height:1.18;
      letter-spacing:-0.5px;color:#FFFFFF;
      text-shadow:0 4px 18px rgba(0,0,0,0.95), 0 0 6px rgba(0,0,0,0.95), 0 2px 0 #000000;
    }
    .caption-word{display:inline-block;margin:0 8px;}
    .caption-active{color:#FACC15;transform:scale(1.08);}
  </style></head>
  <body>
    <div id="stage">
      <div id="bgWrap"><img id="bgImg" src="${imageUri}" /></div>
      <canvas id="fxCanvas" width="${SW}" height="${SH}"></canvas>
      <div id="vignette"></div>
      <div id="grain"></div>
      <div id="subWidget" style="position:absolute;left:50%;top:290px;transform:translateX(-50%);opacity:0;z-index:42;pointer-events:none;">
        <div id="kissBurst" style="position:absolute;left:50%;top:-26px;transform:translateX(-50%);font-size:96px;opacity:0;filter:drop-shadow(0 8px 18px rgba(0,0,0,0.6));">❤️</div>
        <div id="subBtn" style="display:flex;align-items:center;gap:22px;padding:28px 66px;border-radius:999px;background:#E11D48;color:#FFFFFF;font-family:'Anton',Impact,sans-serif;font-size:74px;letter-spacing:2px;box-shadow:0 18px 46px rgba(0,0,0,0.72),0 0 38px rgba(225,29,72,0.58);white-space:nowrap;">
          <span id="subBtnText">SUBSCRIBE</span>
          <span id="bellIcon" style="display:inline-block;font-size:66px;transform-origin:50% 10%;">🔔</span>
        </div>
        <svg id="cursorSvg" width="90" height="90" viewBox="0 0 24 24" style="position:absolute;left:380px;top:170px;filter:drop-shadow(0 8px 14px rgba(0,0,0,0.88));">
          <path d="M5 3l14 9-6.5 1.8L16 20l-2.6 1.2L10 15l-5 4V3z" fill="#FFFFFF" stroke="#0B0F17" stroke-width="1.6" stroke-linejoin="round"/>
        </svg>
      </div>
      <div id="captionBar"><span id="captionLine"></span></div>
    </div>
    <script>
      const __chunks = ${JSON.stringify(chunks)};
      function __easeBack(x){ const c1=1.70158, c3=c1+1; return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2); }
      const canvas = document.getElementById('fxCanvas');
      const ctx = canvas.getContext('2d');
      window.__setFrameTime = function(t, dur) {
        const p = Math.max(0, Math.min(1, dur > 0 ? t / dur : 0));
        const bgWrap = document.getElementById('bgWrap');
        if (bgWrap) bgWrap.style.transform = 'translate(0px,' + (-p * 18).toFixed(1) + 'px) scale(' + (1.03 + p * 0.09).toFixed(4) + ')';
        ctx.clearRect(0, 0, ${SW}, ${SH});
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 14; i++) {
          const bx = ((i * 197 + Math.sin(t * 0.7 + i) * 60) % ${SW});
          const by = ((i * 251 - t * 28 + 2000) % ${SH});
          const r = 6 + (i % 4) * 5;
          const g = ctx.createRadialGradient(bx, by, 1, bx, by, r);
          g.addColorStop(0, 'rgba(253,224,71,0.34)');
          g.addColorStop(1, 'rgba(253,224,71,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(bx, by, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        const sw = document.getElementById('subWidget');
        const btn = document.getElementById('subBtn');
        const txt = document.getElementById('subBtnText');
        const cur = document.getElementById('cursorSvg');
        const bell = document.getElementById('bellIcon');
        const kiss = document.getElementById('kissBurst');
        if (sw && btn && txt && cur && bell && kiss) {
          if (p < 0.46) sw.style.opacity = '0';
          else {
            const enter = Math.min(1, (p - 0.46) / 0.07);
            sw.style.opacity = String(enter);
            const clicked = p >= 0.72;
            const pressScale = (p >= 0.70 && p < 0.76) ? 0.88 : (0.78 + 0.22 * __easeBack(enter));
            sw.style.transform = 'translateX(-50%) scale(' + pressScale.toFixed(3) + ')';
            const cp = Math.min(1, Math.max(0, (p - 0.50) / 0.20));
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

async function encodePageFramesToMp4(browser: Browser, html: string, exactFrames: number, cutDurSec: number, outMp4: string, label: string): Promise<void> {
  const page = await browser.newPage({ viewport: { width: SW, height: SH }, deviceScaleFactor: 1 });
  try {
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
    });
    const t0 = Date.now();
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
        outMp4,
      ]);
      let stderr = '';
      ff.stderr.on('data', (d) => { stderr += String(d); });
      ff.on('error', reject);
      ff.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`${label} encode failed (${code}): ${stderr.slice(-300)}`));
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
    console.log(`[REV2] Rendered ${label} (${exactFrames}f, ${cutDurSec.toFixed(2)}s) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } finally {
    await page.close();
  }
}

async function phase3d(): Promise<void> {
  await fs.mkdir(WORK_DIR, { recursive: true });
  const assetsRoot = path.resolve(process.cwd(), MAYANK_SHORTS_LOCKED_SPEC.assetsRoot);
  const [grainUri, antonFontUri] = await Promise.all([
    fileToDataUri(path.join(assetsRoot, 'textures', 'grain.png'), 'image/png'),
    fileToDataUri(path.join(assetsRoot, 'fonts', 'Anton-Regular.ttf'), 'font/ttf'),
  ]);
  const bundleRes = await esbuild({
    entryPoints: [path.resolve(process.cwd(), 'server', 'gearbox3dClient.ts')],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    minify: true,
    write: false,
  });
  const bundleJs = bundleRes.outputFiles[0].text;
  console.log(`[REV2] 3D bundle ready (${Math.round(bundleJs.length / 1024)} KB)`);

  const browser = await chromium.launch({
    executablePath: CHROME_EXEC,
    headless: true,
    args: [
      '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
      '--use-gl=angle', '--use-angle=swiftshader-webgl',
      '--enable-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
      '--renderer-process-limit=1', '--js-flags=--max-old-space-size=256',
    ],
  });
  try {
    const htmlClash = build3dCutawayHtml({
      mode: 'gear_clash_3d',
      tagText: '3D GEAR CLASH',
      tagBg: '#F97316',
      tagFg: '#FFFFFF',
      spokenText: BEAT3_TEXT,
      capOffsetSec: 3.2,
      capTotalDurSec: 7.6,
      antonFontUri,
      grainUri,
      bundleJs,
    });
    await encodePageFramesToMp4(browser, htmlClash, 88, 4.4, path.join(WORK_DIR, '3d_clash.mp4'), '3d_clash');

    const htmlLock = build3dCutawayHtml({
      mode: 'tcu_lock_3d',
      tagText: '3D SAFETY LOCK',
      tagBg: '#06B6D4',
      tagFg: '#07111A',
      spokenText: BEAT4_TEXT,
      capOffsetSec: 3.2,
      capTotalDurSec: 7.6,
      antonFontUri,
      grainUri,
      bundleJs,
    });
    await encodePageFramesToMp4(browser, htmlLock, 88, 4.4, path.join(WORK_DIR, '3d_lock.mp4'), '3d_lock');
  } finally {
    await browser.close();
  }
}

async function phaseCtaVoice(): Promise<void> {
  await fs.mkdir(WORK_DIR, { recursive: true });
  let voBuf: Buffer | null = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await synthesizeUniformBaritoneWav(NEW_CTA_TEXT);
    console.log(`[REV2] CTA TTS attempt ${attempt}: fromCache=${res.fromCache}, usedFallback=${Boolean(res.usedFallback)}, bytes=${res.buf.length}`);
    if (!res.usedFallback) {
      voBuf = res.buf;
      break;
    }
    await new Promise((r) => setTimeout(r, 2500));
  }
  if (!voBuf) throw new Error('Gemini Charon TTS returned fallback on all 3 attempts — refusing zero-quota voice!');

  const rawPath = path.join(WORK_DIR, 'cta_vo_raw.wav');
  await fs.writeFile(rawPath, voBuf);
  const normPath = path.join(WORK_DIR, 'cta_vo_norm.wav');
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawPath, '-af', 'atempo=1.15', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', normPath]);
  const dur = (await probeMedia(normPath)).durationSec;
  const endPause = 0.55;
  const exactFrames = Math.max(80, Math.round((dur + endPause) * FPS));
  const cutDurSec = exactFrames / FPS;

  const sfxMap = await buildCtaSfx(WORK_DIR);
  const voiceTrack = path.join(WORK_DIR, 'cta_voice_track.wav');
  const sfxTrack = path.join(WORK_DIR, 'cta_sfx_track.wav');
  const ctaAudio = path.join(WORK_DIR, 'cta_audio.wav');

  await assembleStereoPcmTrack([{ path: normPath, startSec: 0, gain: 1.88 }], cutDurSec, voiceTrack);
  await assembleStereoPcmTrack(
    [
      { path: sfxMap.soft_chime, startSec: cutDurSec * 0.05, gain: 0.72 },
      ...(sfxMap.pop ? [{ path: sfxMap.pop, startSec: cutDurSec * 0.48, gain: 0.68 }] : []),
      { path: sfxMap.button_click, startSec: cutDurSec * 0.72, gain: 0.95 },
      ...(sfxMap.ding ? [{ path: sfxMap.ding, startSec: cutDurSec * 0.74, gain: 0.86 }] : []),
    ],
    cutDurSec,
    sfxTrack
  );

  const mixFilter =
    '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=2[vsc][vmix];' +
    '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.95[sfx];' +
    '[sfx][vsc]sidechaincompress=threshold=0.030:ratio=2.0:attack=10:release=150[sfx_duck];' +
    '[vmix][sfx_duck]amix=inputs=2:duration=first:dropout_transition=1:normalize=0,alimiter=limit=0.96[outa]';
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', voiceTrack, '-i', sfxTrack, '-filter_complex', mixFilter, '-map', '[outa]', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', ctaAudio]);
  await fs.writeFile(path.join(WORK_DIR, 'cta_meta.json'), JSON.stringify({ exactFrames, cutDurSec, voiceDur: dur }, null, 2));
  console.log(`[REV2] CTA voice + SFX ready: voice=${dur.toFixed(2)}s, clip=${cutDurSec.toFixed(2)}s (${exactFrames}f)`);
}

async function phaseCtaVideo(): Promise<void> {
  const meta = JSON.parse(await fs.readFile(path.join(WORK_DIR, 'cta_meta.json'), 'utf8')) as { exactFrames: number; cutDurSec: number };
  const assetsRoot = path.resolve(process.cwd(), MAYANK_SHORTS_LOCKED_SPEC.assetsRoot);
  const [grainUri, antonFontUri, puppyUri] = await Promise.all([
    fileToDataUri(path.join(assetsRoot, 'textures', 'grain.png'), 'image/png'),
    fileToDataUri(path.join(assetsRoot, 'fonts', 'Anton-Regular.ttf'), 'font/ttf'),
    fileToDataUri(PUPPY_SRC, 'image/jpeg'),
  ]);
  const browser = await chromium.launch({
    executablePath: CHROME_EXEC,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--renderer-process-limit=1', '--js-flags=--max-old-space-size=256'],
  });
  try {
    const html = buildPuppyCtaHtml({ imageUri: puppyUri, antonFontUri, grainUri, spokenText: NEW_CTA_TEXT });
    await encodePageFramesToMp4(browser, html, meta.exactFrames, meta.cutDurSec, path.join(WORK_DIR, 'cta_puppy.mp4'), 'cta_puppy');
  } finally {
    await browser.close();
  }
}

async function phaseMux(): Promise<void> {
  const meta = JSON.parse(await fs.readFile(path.join(WORK_DIR, 'cta_meta.json'), 'utf8')) as { exactFrames: number; cutDurSec: number };
  const totalSec = 37.15 + meta.cutDurSec;

  // Fresh cover JPEG
  await runCmd('ffmpeg', [
    '-y', '-i', COVER_SRC,
    '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920',
    '-q:v', '2',
    FINAL_THUMB,
  ]);

  // Slice rev1v1 video segments strictly at exact frame boundaries (20 fps -> 0.05s increments)
  const sliceVid = async (start: string, dur: string, frames: number, outName: string) => {
    await runCmd('ffmpeg', [
      '-y', '-threads', '1',
      '-ss', start, '-i', BASE_VIDEO, '-t', dur,
      '-map', '0:v:0', '-frames:v', String(frames),
      '-vf', 'scale=1080:1920,setsar=1,format=yuv420p',
      '-r', String(FPS), '-an',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '15',
      '-video_track_timescale', '30000',
      ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
      path.join(WORK_DIR, outName),
    ]);
  };

  await sliceVid('0.00', '17.60', 352, 'seg0_0_to_1760.mp4');
  await sliceVid('22.00', '3.20', 64, 'seg2_2200_to_2520.mp4');
  await sliceVid('29.60', '7.55', 151, 'seg4_2960_to_3715.mp4');

  const concatList = path.join(WORK_DIR, 'concat_rev2.txt');
  await fs.writeFile(
    concatList,
    [
      `file '${path.join(WORK_DIR, 'seg0_0_to_1760.mp4')}'`,
      `file '${path.join(WORK_DIR, '3d_clash.mp4')}'`,
      `file '${path.join(WORK_DIR, 'seg2_2200_to_2520.mp4')}'`,
      `file '${path.join(WORK_DIR, '3d_lock.mp4')}'`,
      `file '${path.join(WORK_DIR, 'seg4_2960_to_3715.mp4')}'`,
      `file '${path.join(WORK_DIR, 'cta_puppy.mp4')}'`,
    ].join('\n')
  );
  const silentFull = path.join(WORK_DIR, 'rev2_silent.mp4');
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-f', 'concat', '-safe', '0', '-i', concatList, '-c', 'copy', silentFull]);

  // Extract 0.00–37.15s original audio (uniform Gemini Charon + pure auto Foley SFX) and join cleanly with new puppy CTA audio
  const baseAudio = path.join(WORK_DIR, 'base_audio_3715.wav');
  await runCmd('ffmpeg', [
    '-y', '-threads', '1',
    '-i', BASE_VIDEO, '-t', '37.150', '-vn',
    '-af', 'afade=t=out:st=37.10:d=0.05',
    '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', baseAudio,
  ]);
  const ctaAudio = path.join(WORK_DIR, 'cta_audio.wav');
  const joinedAudio = path.join(WORK_DIR, 'rev2_joined.wav');
  const finalAudio = path.join(WORK_DIR, 'rev2_lufs14.wav');
  await runCmd('ffmpeg', [
    '-y', '-threads', '1',
    '-i', baseAudio, '-i', ctaAudio,
    '-filter_complex', '[1:a]afade=t=in:st=0:d=0.03[c];[0:a][c]concat=n=2:v=0:a=1[a]',
    '-map', '[a]', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', joinedAudio,
  ]);
  await runCmd('ffmpeg', [
    '-y', '-threads', '1',
    '-i', joinedAudio,
    '-af', 'loudnorm=I=-14:TP=-1.0:LRA=7',
    '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', finalAudio,
  ]);

  // Final mux with explicit -t totalSec (NEVER -shortest with attached_pic!)
  await runCmd('ffmpeg', [
    '-y', '-threads', '1',
    '-i', silentFull,
    '-i', finalAudio,
    '-i', FINAL_THUMB,
    '-map', '0:v:0',
    '-map', '1:a:0',
    '-map', '2:v:0',
    '-c:v:0', 'libx264', '-preset', 'fast', '-crf', '21', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-ac', '2',
    '-c:v:1', 'mjpeg', '-disposition:v:1', 'attached_pic',
    '-movflags', '+faststart',
    '-t', totalSec.toFixed(3),
    FINAL_VIDEO,
  ]);

  const probe = await probeMedia(FINAL_VIDEO);
  console.log(`[REV2] FINAL READY: ${FINAL_VIDEO} | ${probe.durationSec.toFixed(3)}s | ${probe.width}x${probe.height} | ${totalSec.toFixed(3)}s target`);
}

const phase = process.argv[2] ?? 'all';
(async () => {
  if (phase === '3d') await phase3d();
  else if (phase === 'cta-voice') await phaseCtaVoice();
  else if (phase === 'cta-video') await phaseCtaVideo();
  else if (phase === 'mux') await phaseMux();
  else throw new Error(`Unknown phase: ${phase}`);
})().catch((err) => {
  console.error('[REV2] FAILED:', err);
  process.exit(1);
});
