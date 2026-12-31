import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const SW = 720;
const SH = 1280;
const FPS = 30;
const SRC_VIDEO = path.resolve('public/assets/aistudio/insane-power-story-challenge-facts-720-ytshorts.savetube.me_d7cd301d.mp4');
const WORK_DIR = path.resolve('.work/statue_short');
const OUT_DIR = path.resolve('outputs');
const FINAL_MP4 = path.join(OUT_DIR, 'statue-short-final.mp4');
const CHROME_EXEC = '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';

function runCmd(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += String(d)));
    p.stderr.on('data', (d) => (err += String(d)));
    p.on('error', reject);
    p.on('close', (c) => (c === 0 ? resolve({ out, err }) : reject(new Error(`${cmd} ${c}: ${err.slice(-350)}`))));
  });
}

function buildChunks(text, startSec, endSec) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const chunks = [];
  let i = 0;
  while (i < words.length) {
    const take = Math.min(4, words.length - i);
    chunks.push(words.slice(i, i + take).join(' '));
    i += take;
  }
  const totalChars = chunks.reduce((a, c) => a + c.length, 0) || 1;
  let cur = startSec;
  const span = Math.max(0.4, endSec - startSec);
  return chunks.map((txt, idx) => {
    const dur = span * (txt.length / totalChars);
    const s = cur;
    const e = idx === chunks.length - 1 ? endSec : cur + dur;
    cur = e;
    return { text: txt, start: s, end: e };
  });
}

async function main() {
  const meta = JSON.parse(await fs.readFile(path.join(WORK_DIR, 'meta.json'), 'utf8'));
  const totalDur = meta.totalDurSec;
  const mainDur = 18.16;
  const outroDur = Math.max(4.0, totalDur - mainDur);
  const outroFrames = Math.round(outroDur * FPS);

  // 1) Extract last frame for sleek blurred glass outro backdrop + crisp cover thumb from t=12.6s (ball knockout hook!)
  const lastFrame = path.join(WORK_DIR, 'last_frame.jpg');
  const coverThumb = path.join(OUT_DIR, 'statue-short-cover.jpg');
  await runCmd('ffmpeg', ['-nostdin', '-y', '-ss', '17.80', '-i', SRC_VIDEO, '-frames:v', '1', '-q:v', '2', lastFrame]);
  await runCmd('ffmpeg', ['-nostdin', '-y', '-ss', '12.65', '-i', SRC_VIDEO, '-frames:v', '1', '-vf', 'scale=720:1280:flags=lanczos,eq=contrast=1.15:saturation=1.25,unsharp=3:3:0.55', '-q:v', '2', coverThumb]);
  const lastBgUri = `data:image/jpeg;base64,${(await fs.readFile(lastFrame)).toString('base64')}`;

  // 2) Render crisp animated Subscribe Motion Graphics Outro (135f @ 30fps, 720x1280) via Playwright!
  const b6 = meta.beats[5];
  const b6Chunks = buildChunks(b6.cap, b6.startSec - mainDur, b6.endSec - mainDur);
  const outroHtml = `<!DOCTYPE html>
  <html><head><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0;padding:0;}
    html,body{width:${SW}px;height:${SH}px;overflow:hidden;background:#070a12;font-family:'Inter',Arial,Helvetica,sans-serif;}
    #stage{position:relative;width:${SW}px;height:${SH}px;overflow:hidden;background:#070a12;}
    #bgImg{position:absolute;inset:-40px;width:${SW + 80}px;height:${SH + 80}px;object-fit:cover;filter:blur(22px) brightness(0.42) saturate(1.3);transform-origin:50% 50%;}
    #gradOverlay{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 44%,rgba(225,29,72,0.22) 0%,rgba(7,10,18,0.68) 65%,rgba(4,6,12,0.92) 100%);}
    #fxCanvas{position:absolute;inset:0;width:${SW}px;height:${SH}px;pointer-events:none;z-index:10;}
    #card{
      position:absolute;left:50%;top:43%;transform:translate(-50%,-50%);
      width:620px;padding:48px 32px;border-radius:36px;z-index:20;
      background:rgba(15,23,42,0.72);backdrop-filter:blur(16px);
      border:2px solid rgba(255,255,255,0.16);
      box-shadow:0 28px 80px rgba(0,0,0,0.75);
      display:flex;flex-direction:column;align-items:center;gap:26px;text-align:center;
    }
    #headline{
      font-weight:900;font-size:46px;letter-spacing:1px;line-height:1.12;color:#FFFFFF;
      text-transform:uppercase;text-shadow:0 4px 16px rgba(0,0,0,0.85);
    }
    #headline span{color:#FACC15;}
    #subBtn{
      position:relative;display:flex;align-items:center;gap:16px;
      padding:22px 54px;border-radius:999px;background:#E11D48;color:#FFFFFF;
      font-weight:900;font-size:46px;letter-spacing:2px;white-space:nowrap;
      box-shadow:0 16px 40px rgba(225,29,72,0.55),0 8px 24px rgba(0,0,0,0.7);
    }
    #bell{display:inline-block;font-size:44px;transform-origin:50% 10%;}
    #likeRow{display:flex;align-items:center;gap:18px;font-weight:800;font-size:28px;color:#E2E8F0;opacity:0.95;}
    .pill{padding:10px 22px;border-radius:999px;background:rgba(255,255,255,0.10);border:1.5px solid rgba(255,255,255,0.18);}
    #cursor{position:absolute;width:62px;height:62px;left:500px;top:620px;z-index:35;filter:drop-shadow(0 6px 12px rgba(0,0,0,0.9));}
    #captionBar{
      position:absolute;left:36px;right:36px;bottom:118px;z-index:40;text-align:center;
      font-weight:900;font-size:42px;line-height:1.2;color:#FFFFFF;
      text-shadow:0 4px 14px rgba(0,0,0,0.95),0 2px 0 #000;
    }
    .cw{display:inline-block;margin:0 5px;}
    .ca{color:#FACC15;transform:scale(1.08);}
  </style></head>
  <body>
    <div id="stage">
      <img id="bgImg" src="${lastBgUri}" />
      <div id="gradOverlay"></div>
      <canvas id="fxCanvas" width="${SW}" height="${SH}"></canvas>
      <div id="card">
        <div id="headline">AUR <span>SHOCKING</span> VIDEOS<br/>KE LIYE!</div>
        <div id="subBtn">
          <span id="subTxt">SUBSCRIBE</span>
          <span id="bell">🔔</span>
        </div>
        <div id="likeRow">
          <div class="pill" id="likePill">👍 LIKE</div>
          <div class="pill">💬 COMMENT</div>
        </div>
      </div>
      <svg id="cursor" viewBox="0 0 24 24"><path d="M5 3l14 9-6.5 1.8L16 20l-2.6 1.2L10 15l-5 4V3z" fill="#FFFFFF" stroke="#090D16" stroke-width="1.6" stroke-linejoin="round"/></svg>
      <div id="captionBar"><span id="capLine"></span></div>
    </div>
    <script>
      const __chunks = ${JSON.stringify(b6Chunks)};
      const cvs = document.getElementById('fxCanvas');
      const ctx = cvs.getContext('2d');
      const particles = [];
      for (let i = 0; i < 36; i++) {
        particles.push({
          x0: 360 + ((i % 9) - 4) * 52,
          y0: 540,
          vx: (((i * 73) % 100) - 50) * 6.5,
          vy: -160 - ((i * 41) % 340),
          col: ['#FACC15', '#FB7185', '#38BDF8', '#FFFFFF', '#F97316'][i % 5],
          sz: 6 + (i % 6) * 2.5,
          heart: i % 6 === 0,
        });
      }
      function easeBack(x){ const c1=1.70158, c3=c1+1; return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2); }
      window.__setFrameTime = function(t, dur) {
        const p = Math.max(0, Math.min(1, t / Math.max(0.01, dur)));
        const bg = document.getElementById('bgImg');
        bg.style.transform = 'scale(' + (1.04 + p * 0.08).toFixed(4) + ')';

        const card = document.getElementById('card');
        const enter = Math.min(1, p / 0.14);
        card.style.opacity = String(enter);
        card.style.transform = 'translate(-50%,-50%) scale(' + (0.78 + 0.22 * easeBack(enter)).toFixed(3) + ')';

        const btn = document.getElementById('subBtn');
        const txt = document.getElementById('subTxt');
        const bell = document.getElementById('bell');
        const cur = document.getElementById('cursor');
        const likePill = document.getElementById('likePill');

        const clicked = p >= 0.52;
        const press = (p >= 0.50 && p < 0.56) ? 0.88 : (clicked ? 1.0 : (1 + Math.sin(t * 7.5) * 0.04));
        btn.style.transform = 'scale(' + press.toFixed(3) + ')';

        const cp = Math.min(1, Math.max(0, (p - 0.22) / 0.28));
        const curX = 560 - cp * 190 + (clicked ? (p - 0.52) * 18 : 0);
        const curY = 820 - cp * 235 + (clicked ? (p - 0.52) * 14 : 0);
        cur.style.left = curX.toFixed(1) + 'px';
        cur.style.top = curY.toFixed(1) + 'px';

        if (clicked) {
          btn.style.background = '#1E293B';
          btn.style.boxShadow = '0 0 0 4px #FACC15, 0 18px 46px rgba(250,204,21,0.38)';
          txt.textContent = 'SUBSCRIBED';
          const ring = Math.sin((p - 0.52) * 56) * Math.max(0, 1 - (p - 0.52) * 2.8) * 30;
          bell.style.transform = 'rotate(' + ring.toFixed(1) + 'deg)';
          likePill.style.background = 'rgba(250,204,21,0.22)';
          likePill.style.borderColor = '#FACC15';
          likePill.style.color = '#FACC15';
        } else {
          btn.style.background = '#E11D48';
          txt.textContent = 'SUBSCRIBE';
          bell.style.transform = 'rotate(0deg)';
        }

        ctx.clearRect(0, 0, ${SW}, ${SH});
        // Ambient golden floating dust
        for (let i = 0; i < 14; i++) {
          const bx = ((i * 157 + Math.sin(t * 0.9 + i) * 40) % ${SW});
          const by = ((i * 211 - t * 38 + 1600) % ${SH});
          const r = 4 + (i % 4) * 3;
          ctx.fillStyle = 'rgba(250,204,21,0.24)';
          ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
        }
        // Confetti + heart burst on click!
        if (clicked) {
          const bp = Math.min(1, (p - 0.52) / 0.48);
          for (const pt of particles) {
            const x = pt.x0 + pt.vx * bp;
            const y = pt.y0 + pt.vy * bp + 420 * bp * bp;
            ctx.globalAlpha = Math.max(0, 1 - bp * 1.15);
            if (pt.heart) {
              ctx.font = (24 + pt.sz) + 'px serif';
              ctx.fillText('❤️', x, y);
            } else {
              ctx.fillStyle = pt.col;
              ctx.fillRect(x, y, pt.sz, pt.sz * 1.5);
            }
          }
          ctx.globalAlpha = 1;
        }
        // Expanding click shockwave ring
        if (p >= 0.52 && p < 0.78) {
          const rp = (p - 0.52) / 0.26;
          ctx.strokeStyle = 'rgba(250,204,21,' + ((1 - rp) * 0.85).toFixed(3) + ')';
          ctx.lineWidth = 6 * (1 - rp);
          ctx.beginPath();
          ctx.arc(360, 560, 80 + rp * 260, 0, Math.PI * 2);
          ctx.stroke();
        }

        const cap = document.getElementById('capLine');
        if (cap && __chunks.length) {
          let active = null;
          for (const ch of __chunks) { if (t >= ch.start - 0.05 && t <= ch.end + 0.2) { active = ch; break; } }
          if (!active && t > 0) active = __chunks[__chunks.length - 1];
          if (active) {
            const words = active.text.split(' ');
            const lp = Math.max(0, Math.min(1, (t - active.start) / Math.max(0.05, active.end - active.start)));
            const fIdx = Math.min(words.length - 1, Math.floor(lp * words.length));
            cap.innerHTML = words.map((w, i) => '<span class="cw ' + (i === fIdx ? 'ca' : '') + '">' + w + '</span>').join(' ');
          }
        }
      };
    </script>
  </body></html>`;

  const outroMp4 = path.join(WORK_DIR, 'outro.mp4');
  const browser = await chromium.launch({
    executablePath: CHROME_EXEC,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--renderer-process-limit=1', '--js-flags=--max-old-space-size=256'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: SW, height: SH }, deviceScaleFactor: 1 });
    await page.setContent(outroHtml, { waitUntil: 'load' });
    await new Promise((resolve, reject) => {
      const ff = spawn('ffmpeg', [
        '-nostdin', '-y', '-threads', '2',
        '-framerate', String(FPS), '-f', 'image2pipe', '-vcodec', 'mjpeg', '-i', 'pipe:0',
        '-vf', 'setsar=1,format=yuv420p',
        '-frames:v', String(outroFrames), '-r', String(FPS),
        '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '20',
        '-video_track_timescale', '30000',
        '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
        outroMp4,
      ]);
      let err = '';
      ff.stderr.on('data', (d) => (err += String(d)));
      ff.on('error', reject);
      ff.on('close', (c) => (c === 0 ? resolve() : reject(new Error(`outro ff ${c}: ${err.slice(-300)}`))));
      (async () => {
        try {
          for (let f = 0; f < outroFrames; f++) {
            await page.evaluate(({ t, d }) => window.__setFrameTime(t, d), { t: f / FPS, d: outroDur });
            const jpg = await page.screenshot({ type: 'jpeg', quality: 88 });
            if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));
          }
          ff.stdin.end();
        } catch (e) {
          ff.kill('SIGKILL');
          reject(e);
        }
      })();
    });
    console.log(`[OUTRO] Rendered ${outroFrames}f (${outroDur.toFixed(2)}s)`);
  } finally {
    await browser.close();
  }

  // 3) Render synced transparent caption/badge overlays via ffmpeg drawtext (blazing fast!) + viral color grade!
  const fontCandidates = [
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
  ];
  let fontPath = fontCandidates[0];
  for (const fc of fontCandidates) {
    try { await fs.access(fc); fontPath = fc; break; } catch {}
  }

  const esc = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, '\u2019').replace(/:/g, '\\:').replace(/%/g, '\\%');
  const drawFilters = [];

  for (const b of meta.beats.slice(0, 5)) {
    if (b.tag) {
      drawFilters.push(
        `drawtext=fontfile='${fontPath}':text='${esc(b.tag)}':fontcolor=${b.tagText}:fontsize=38:box=1:boxcolor=${b.tagColor}@0.95:boxborderw=14:x=(w-text_w)/2:y=115:enable='between(t,${b.startSec.toFixed(2)},${b.slotEndSec.toFixed(2)})'`
      );
    }
    const chs = buildChunks(b.cap, b.startSec, b.endSec);
    for (const ch of chs) {
      drawFilters.push(
        `drawtext=fontfile='${fontPath}':text='${esc(ch.text)}':fontcolor=white:fontsize=38:borderw=4:bordercolor=black:shadowcolor=black@0.85:shadowx=2:shadowy=3:x=(w-text_w)/2:y=1040:enable='between(t,${ch.start.toFixed(2)},${ch.end.toFixed(2)})'`
      );
    }
  }

  const mainGraded = path.join(WORK_DIR, 'main_graded.mp4');
  const vfChain = [
    'scale=720:1280:flags=lanczos',
    'eq=contrast=1.12:brightness=-0.01:saturation=1.22',
    'colorchannelmixer=rr=1.04:gg=1.00:bb=1.04:rb=0.02:br=-0.02',
    'unsharp=3:3:0.55',
    ...drawFilters,
    'setsar=1,format=yuv420p',
  ].join(',');

  await runCmd('ffmpeg', [
    '-nostdin', '-y', '-threads', '2',
    '-i', SRC_VIDEO,
    '-vf', vfChain,
    '-t', mainDur.toFixed(3),
    '-r', String(FPS), '-an',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '20',
    '-video_track_timescale', '30000',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
    mainGraded,
  ]);
  console.log('[MAIN] Graded & captioned main video ready');

  // 4) Concat main + animated Subscribe outro & mux final audio + cover attached_pic!
  const concatTxt = path.join(WORK_DIR, 'concat.txt');
  await fs.writeFile(concatTxt, `file '${mainGraded}'\nfile '${outroMp4}'\n`);
  const silentFull = path.join(WORK_DIR, 'silent_full.mp4');
  await runCmd('ffmpeg', ['-nostdin', '-y', '-f', 'concat', '-safe', '0', '-i', concatTxt, '-c', 'copy', silentFull]);

  await runCmd('ffmpeg', [
    '-nostdin', '-y', '-threads', '2',
    '-i', silentFull,
    '-i', path.join(WORK_DIR, 'final_audio.wav'),
    '-i', coverThumb,
    '-map', '0:v:0', '-map', '1:a:0', '-map', '2:v:0',
    '-c:v:0', 'copy',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-ac', '2',
    '-c:v:1', 'mjpeg', '-disposition:v:1', 'attached_pic',
    '-movflags', '+faststart',
    '-t', totalDur.toFixed(3),
    FINAL_MP4,
  ]);
  console.log(`[FINAL] Ready: ${FINAL_MP4} (${totalDur.toFixed(2)}s)`);
}

main().catch((e) => { console.error('[FATAL]', e); process.exit(1); });
