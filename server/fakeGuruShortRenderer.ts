import crypto from 'node:crypto';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import {
  assembleStereoPcmTrack,
  type MediaVisualKey,
  prepareAssets,
  type PreparedAssets,
  type SfxKey,
  synthesizeUniformBaritoneWav,
} from './fakeGuruRenderer.ts';
import { generateAssSubtitles, probeMedia, runCmd } from './media.ts';
import { MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { ProductionJob } from './types.ts';

export const FAKE_GURU_SHORT_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'Lamborghini, Private Jet aur $50,000/Month?! 😱 Full Video Channel Par Upload Hai! #Shorts',
    '95% Log FAIL! In Jhoote Millionaires Ka Asli Course Scam Exposed 🔥 #Shorts #MrMeerOfficial',
    'Instagram Par "Comment GOLD" Ka Asli Jaal! Watch Full Exposé on Channel 👇 #Shorts',
  ],
  description:
    'Raat ke do baje mobile par chamakti Lamborghini, private jet aur $50,000 mahana ka profit dekh kar ruk jayein! Teen sau dollar ki kiraye ki car aur sau dollar ke nakli jet studio ke peeche 95% students ka nuqsaan chhupa hai.\n\n📺 FULL 9-MINUTE EXPOSÉ DOCUMENTARY CHANNEL PAR UPLOAD HAI!\nMr Meer Official par ja kar abhi poori video dekhein (Related Video / Pinned Comment mein link maujood hai).\n\n#Shorts #MrMeerOfficial #FakeGurusExposed #CourseScam #OnlineScamAlert #RomanUrdu #YouTubeShorts',
  tags: 'mr meer official, fake wealth gurus shorts, course becho crorepati bano, rented lamborghini scam, fake dropshipping shorts, comment gold instagram scam, full video on channel, viral documentary shorts pakistan india, online earning scam expose',
  hashtags: ['#Shorts', '#MrMeerOfficial', '#FakeGurusExposed', '#CourseScam', '#YouTubeShorts'],
  pinnedComment:
    '📺 FULL 9-MINUTE EXPOSÉ DOCUMENTARY ABHI CHANNEL PAR UPLOAD HAI! 🔥 Channel par jayein ya Related Video par click karke FTC saboot, $10,000 upsell jaal aur 5 Red Flags poori tafseel se dekhein! 👇',
};

const SW = 1080;
const SH = 1920;
const FPS = 24;

type ShortAeSceneId =
  | 'ae_short_hook_hud'
  | 'ae_short_reality_expose'
  | 'ae_short_full_video_cta';

interface ShortBeatSpec {
  id: string;
  text: string;
  aeScene: ShortAeSceneId;
  splitShots?: Array<{ key: MediaVisualKey; zoomMode: 'in' | 'out' | 'crash'; startSec?: number }>;
  hostWarningSplit?: boolean;
  sfxOnStart: SfxKey;
  sfxMid: SfxKey;
}

const SHORT_BEATS: ShortBeatSpec[] = [
  {
    id: 's01_hook_reel',
    text: 'Raat ke do baje mobile par ek Reel aati hai: chamakti Lamborghini, private jet aur pachaas hazar dollar mahana profit! Woh kehta hai: Comment GOLD likho!',
    aeScene: 'ae_short_hook_hud',
    splitShots: [
      { key: 'ai_rented_set', zoomMode: 'crash' },
      { key: 'vid_scroll_1', zoomMode: 'in', startSec: 1.0 },
      { key: 'ai_fake_laptop', zoomMode: 'in' },
    ],
    sfxOnStart: 'tick',
    sfxMid: 'bass_drop',
  },
  {
    id: 's02_reality_expose',
    text: 'Lekin haqeeqat? Teen sau dollar ki kiraye ki car, sau dollar ka nakli jet studio, aur laptop par Inspect Element — 95 feesad log kuch nahi kamate!',
    aeScene: 'ae_short_reality_expose',
    hostWarningSplit: true,
    sfxOnStart: 'glitch',
    sfxMid: 'impact',
  },
  {
    id: 's03_full_video_cta',
    text: 'In jhoote millionaires ka poora course scam aur FTC saboot janne ke liye abhi MR MEER OFFICIAL par poori video dekhein — Full Video channel par upload hai!',
    aeScene: 'ae_short_full_video_cta',
    sfxOnStart: 'riser',
    sfxMid: 'chime',
  },
];

function buildVerticalAeHtml(sceneId: ShortAeSceneId, fullThumbDataUri: string): string {
  const sharedCss = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { zoom: 0.5; }
    html, body {
      width: 1080px; height: 1920px; overflow: hidden;
      background: #06080f; color: #f8fafc;
      font-family: 'Montserrat', 'Arial Black', Arial, sans-serif;
    }
    .grid-bg {
      position: absolute; inset: -60px;
      background-image:
        radial-gradient(circle at 50% 35%, rgba(220,38,38,0.22), transparent 62%),
        linear-gradient(rgba(148,163,184,0.07) 1px, transparent 1px),
        linear-gradient(90deg, rgba(148,163,184,0.07) 1px, transparent 1px);
      background-size: 100% 100%, 64px 64px, 64px 64px;
    }
    .vignette {
      position: absolute; inset: 0; pointer-events: none;
      background: radial-gradient(circle at 50% 45%, transparent 45%, rgba(2,4,10,0.88) 100%);
    }
    .top-tag {
      position: absolute; top: 96px; left: 50%; transform: translateX(-50%);
      background: rgba(220,38,38,0.92); color: #fff;
      font-size: 26px; font-weight: 900; letter-spacing: 4px;
      padding: 14px 32px; border-radius: 10px;
      border: 2px solid rgba(254,240,138,0.45);
      box-shadow: 0 12px 35px rgba(220,38,38,0.5);
      white-space: nowrap;
    }
  `;

  if (sceneId === 'ae_short_hook_hud') {
    return `<!doctype html><html><head><style>${sharedCss}
      .clock {
        position: absolute; top: 210px; width: 100%; text-align: center;
        font-size: 148px; font-weight: 900; color: #ef4444; letter-spacing: 6px;
        text-shadow: 0 0 48px rgba(239,68,68,0.75);
      }
      .sub-clock {
        position: absolute; top: 382px; width: 100%; text-align: center;
        font-size: 32px; font-weight: 800; letter-spacing: 4px; color: #cbd5e1;
      }
      .phone-card {
        position: absolute; left: 90px; right: 90px; top: 490px;
        background: rgba(12,18,32,0.95);
        border: 3px solid #22c55e; border-radius: 28px;
        padding: 46px 40px;
        box-shadow: 0 28px 80px rgba(34,197,94,0.28);
        display: flex; flex-direction: column; align-items: center; gap: 22px;
      }
      .lbl { font-size: 26px; font-weight: 900; letter-spacing: 3px; color: #fde047; }
      .profit {
        font-size: 112px; font-weight: 900; color: #4ade80; line-height: 1;
        text-shadow: 0 8px 30px rgba(74,222,128,0.45);
      }
      .chips { display: flex; gap: 18px; flex-wrap: wrap; justify-content: center; margin-top: 8px; }
      .chip {
        background: rgba(30,41,59,0.95); border: 1.5px solid rgba(255,255,255,0.2);
        padding: 14px 26px; border-radius: 12px; font-size: 28px; font-weight: 800; color: #fff;
      }
      .bait {
        position: absolute; left: 105px; right: 105px; top: 1010px;
        background: linear-gradient(90deg, #facc15, #f97316);
        color: #090d16; text-align: center;
        font-size: 56px; font-weight: 900; letter-spacing: 1px;
        padding: 30px 24px; border-radius: 20px;
        box-shadow: 0 22px 60px rgba(250,204,21,0.5);
      }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="top-tag">MR MEER OFFICIAL · EXPOSÉ</div>
      <div class="clock" id="clk">02:00 AM</div>
      <div class="sub-clock">REEL SCROLLING TRAP</div>
      <div class="phone-card" id="pcard">
        <div class="lbl">GURU CLAIMED MONTHLY PROFIT</div>
        <div class="profit" id="prof">+$0</div>
        <div class="chips">
          <div class="chip">LAMBORGHINI</div>
          <div class="chip">PRIVATE JET</div>
        </div>
      </div>
      <div class="bait" id="bait">COMMENT "GOLD" 👇</div>
      <div class="vignette"></div>
      <script>
        const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(0.5, dur);
          const cp = ease(Math.min(1, p * 1.6));
          document.getElementById('prof').textContent = '+$' + Math.round(cp * 50000).toLocaleString();
          const bp = ease(Math.max(0, Math.min(1, (p - 0.35) * 3.0)));
          const bait = document.getElementById('bait');
          bait.style.opacity = String(bp);
          bait.style.transform = 'scale(' + (0.82 + bp * 0.18 + Math.sin(t * 7) * 0.02).toFixed(3) + ')';
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_short_reality_expose') {
    return `<!doctype html><html><head><style>${sharedCss}
      .wrap { position: absolute; left: 72px; right: 72px; top: 210px; display: flex; flex-direction: column; gap: 28px; }
      .h1 { font-size: 74px; font-weight: 900; line-height: 1.04; text-align: center; }
      .card {
        background: rgba(15,23,42,0.92);
        border: 2px solid rgba(255,255,255,0.16);
        border-left: 14px solid #ef4444;
        border-radius: 20px; padding: 30px 34px;
        display: flex; justify-content: space-between; align-items: center;
      }
      .ct { font-size: 38px; font-weight: 900; color: #ffffff; }
      .cs { font-size: 24px; font-weight: 700; color: #94a3b8; margin-top: 6px; }
      .price { font-size: 52px; font-weight: 900; color: #fde047; white-space: nowrap; }
      .fail-box {
        margin-top: 10px;
        background: rgba(127,29,29,0.92); border: 3px solid #ef4444;
        border-radius: 22px; padding: 32px; text-align: center;
      }
      .fail-num { font-size: 118px; font-weight: 900; color: #fde047; line-height: 1; }
      .fail-lbl { font-size: 36px; font-weight: 900; color: #ffffff; margin-top: 10px; letter-spacing: 2px; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="top-tag">ASLI SACH · EXPOSED</div>
      <div class="wrap">
        <div class="h1">KIRAYE KI <span style="color:#ef4444;">AMEERI!</span></div>
        <div class="card" id="c1">
          <div><div class="ct">LAMBORGHINI RENT</div><div class="cs">Dubai / Miami hourly shoot</div></div>
          <div class="price">$300/HR</div>
        </div>
        <div class="card" id="c2">
          <div><div class="ct">FAKE JET STUDIO</div><div class="cs">Warehouse prop set</div></div>
          <div class="price">$100/HR</div>
        </div>
        <div class="card" id="c3">
          <div><div class="ct">LAPTOP DASHBOARD</div><div class="cs">Browser edit trick</div></div>
          <div class="price" style="color:#ef4444;">FAKE HTML</div>
        </div>
        <div class="fail-box" id="fb">
          <div class="fail-num" id="fnum">0%</div>
          <div class="fail-lbl">STUDENTS KUCH NAHI KAMATE!</div>
        </div>
      </div>
      <div class="vignette"></div>
      <script>
        const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(0.5, dur);
          ['c1','c2','c3'].forEach((id, i) => {
            const cp = ease(Math.max(0, Math.min(1, (p - i * 0.14) * 3.5)));
            const el = document.getElementById(id);
            el.style.opacity = String(cp);
            el.style.transform = 'translateX(' + ((1 - cp) * 70).toFixed(1) + 'px)';
          });
          const fp = ease(Math.max(0, Math.min(1, (p - 0.35) * 2.2)));
          document.getElementById('fnum').textContent = Math.round(fp * 95) + '% FAIL';
          document.getElementById('fb').style.transform = 'scale(' + (0.9 + fp * 0.1).toFixed(3) + ')';
        };
      </script>
    </body></html>`;
  }

  // ae_short_full_video_cta
  return `<!doctype html><html><head><style>${sharedCss}
    .wrap { position: absolute; left: 64px; right: 64px; top: 150px; display: flex; flex-direction: column; align-items: center; gap: 30px; }
    .alert {
      background: linear-gradient(90deg, #dc2626, #b91c1c);
      color: #fff; font-size: 38px; font-weight: 900; letter-spacing: 3px;
      padding: 18px 38px; border-radius: 14px;
      border: 2px solid #fde047;
      box-shadow: 0 18px 50px rgba(220,38,38,0.6);
      text-align: center;
    }
    .title { font-size: 66px; font-weight: 900; text-align: center; line-height: 1.08; }
    .title span { color: #facc15; }
    .yt-frame {
      width: 940px; border-radius: 24px; overflow: hidden;
      border: 4px solid #facc15;
      background: #0b101b;
      box-shadow: 0 30px 90px rgba(250,204,21,0.35);
      position: relative;
    }
    .yt-frame img { width: 100%; height: 528px; object-fit: cover; display: block; }
    .play-btn {
      position: absolute; left: 50%; top: 44%; transform: translate(-50%, -50%);
      width: 132px; height: 92px; border-radius: 22px;
      background: rgba(220,38,38,0.95); border: 3px solid #fff;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 16px 40px rgba(0,0,0,0.8);
    }
    .tri { width: 0; height: 0; border-left: 40px solid #fff; border-top: 24px solid transparent; border-bottom: 24px solid transparent; margin-left: 8px; }
    .dur-badge {
      position: absolute; right: 20px; bottom: 96px;
      background: rgba(0,0,0,0.88); color: #fff;
      font-size: 28px; font-weight: 900; padding: 8px 18px; border-radius: 8px;
    }
    .yt-meta { padding: 20px 26px; display: flex; justify-content: space-between; align-items: center; background: #0f172a; }
    .yt-t { font-size: 28px; font-weight: 900; color: #fff; }
    .yt-ch { font-size: 23px; font-weight: 800; color: #facc15; margin-top: 4px; }
    .cta-box {
      width: 940px;
      background: linear-gradient(90deg, #facc15, #f97316);
      color: #090d16; border-radius: 20px; padding: 26px 32px;
      text-align: center;
      box-shadow: 0 22px 60px rgba(249,115,22,0.5);
    }
    .cta-main { font-size: 46px; font-weight: 900; letter-spacing: 0.5px; }
    .cta-sub { font-size: 28px; font-weight: 900; margin-top: 6px; color: #7f1d1d; }
  </style></head><body>
    <div class="grid-bg"></div>
    <div class="wrap">
      <div class="alert">FULL DOCUMENTARY UPLOADED!</div>
      <div class="title">POORA SCAM &amp; <span>FTC SABOOT</span> DEKHEIN</div>
      <div class="yt-frame" id="ytFrame">
        <img src="${fullThumbDataUri}" alt="Full Exposé" />
        <div class="play-btn" id="pbtn"><div class="tri"></div></div>
        <div class="dur-badge">09:10 · FULL VIDEO</div>
        <div class="yt-meta">
          <div>
            <div class="yt-t">COURSE BECHO, CROREPATI BANO? EXPOSÉ</div>
            <div class="yt-ch">MR MEER OFFICIAL · CHANNEL PAR UPLOAD HAI</div>
          </div>
        </div>
      </div>
      <div class="cta-box" id="ctaBox">
        <div class="cta-main">CHANNEL PAR POORI VIDEO DEKHEIN</div>
        <div class="cta-sub">LINK PINNED COMMENT &amp; RELATED VIDEO MEIN HAI</div>
      </div>
    </div>
    <div class="vignette"></div>
    <script>
      const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
      window.__setFrameTime = (t, dur) => {
        const p = t / Math.max(0.5, dur);
        const f = ease(Math.min(1, p * 2.2));
        document.getElementById('ytFrame').style.transform = 'scale(' + (0.88 + f * 0.12).toFixed(3) + ')';
        document.getElementById('pbtn').style.transform = 'translate(-50%,-50%) scale(' + (1 + Math.sin(t * 8) * 0.08).toFixed(3) + ')';
        document.getElementById('ctaBox').style.transform = 'translateY(' + (Math.sin(t * 6) * 8).toFixed(1) + 'px)';
      };
    </script>
  </body></html>`;
}

async function renderVerticalAeClip(params: {
  browser: Browser;
  sceneId: ShortAeSceneId;
  fullThumbDataUri: string;
  exactFrames: number;
  assPath: string;
  outMp4: string;
}): Promise<void> {
  const { browser, sceneId, fullThumbDataUri, exactFrames, assPath, outMp4 } = params;
  const durSec = exactFrames / FPS;
  const sceneHtml = buildVerticalAeHtml(sceneId, fullThumbDataUri);
  const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 });
  try {
    await page.setContent(sceneHtml, { waitUntil: 'load' });
    const { spawn } = await import('node:child_process');
    await new Promise<void>((resolve, reject) => {
      const escapedAss = assPath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
      const ff = spawn('ffmpeg', [
        '-y',
        '-threads',
        '1',
        '-f',
        'image2pipe',
        '-vcodec',
        'mjpeg',
        '-r',
        String(FPS),
        '-i',
        'pipe:0',
        '-vf',
        `scale=${SW}:${SH}:flags=lanczos,setsar=1,subtitles='${escapedAss}',format=yuv420p`,
        '-frames:v',
        String(exactFrames),
        '-an',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '23',
        '-maxrate',
        '950k',
        '-bufsize',
        '1900k',
        '-video_track_timescale',
        '24000',
        outMp4,
      ]);

      let stderr = '';
      ff.stderr.on('data', (d) => {
        stderr += String(d);
      });
      ff.on('error', reject);
      ff.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`Short AE pipe failed (${code}): ${stderr.slice(-400)}`));
      });

      (async () => {
        try {
          for (let f = 0; f < exactFrames; f++) {
            const t = f / FPS;
            await page.evaluate(
              ({ tSec, dSec }) => {
                const fn = (window as unknown as { __setFrameTime?: (t: number, d: number) => void }).__setFrameTime;
                if (fn) fn(tSec, dSec);
              },
              { tSec: t, dSec: durSec }
            );
            const shot = await page.screenshot({ type: 'jpeg', quality: 86 });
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
}

async function renderVerticalMontageClip(params: {
  shots: Array<{ key: MediaVisualKey; zoomMode: 'in' | 'out' | 'crash'; startSec?: number }>;
  exactFrames: number;
  assets: PreparedAssets;
  assPath: string;
  outMp4: string;
}): Promise<void> {
  const { shots, exactFrames, assets, assPath, outMp4 } = params;
  const subCount = Math.max(1, shots.length);
  const baseFrames = Math.floor(exactFrames / subCount);
  const subFrameCounts = shots.map((_, idx) =>
    idx === subCount - 1 ? exactFrames - baseFrames * (subCount - 1) : baseFrames
  );

  const inputs: string[] = [];
  const chains: string[] = [];
  const concatLabels: string[] = [];

  shots.forEach((shot, idx) => {
    const src = assets.mediaPaths[shot.key];
    const isImage = /\.(jpe?g|png|webp)$/i.test(src);
    const fCount = subFrameCounts[idx];
    const sec = fCount / FPS;
    if (isImage) {
      inputs.push('-loop', '1', '-t', (sec + 0.4).toFixed(2), '-i', src);
      const panSpeed = shot.zoomMode === 'crash' ? 14 : 6;
      chains.push(
        `[${idx}:v]fps=${FPS},scale=1280:2100:force_original_aspect_ratio=increase,crop=1280:2100,crop=w=${SW}:h=${SH}:x='min(190,n*${panSpeed})':y='min(160,n*3)',setsar=1,eq=contrast=1.10:saturation=0.96,vignette=PI/4.5,trim=0:${sec.toFixed(3)},setpts=PTS-STARTPTS[s${idx}]`
      );
    } else {
      const ss = shot.startSec ?? 0;
      inputs.push('-stream_loop', '-1', '-ss', ss.toFixed(2), '-i', src);
      chains.push(
        `[${idx}:v]fps=${FPS},scale=${SW}:${SH}:force_original_aspect_ratio=increase,crop=${SW}:${SH},setsar=1,eq=contrast=1.10:saturation=0.96,vignette=PI/4.5,trim=0:${sec.toFixed(3)},setpts=PTS-STARTPTS[s${idx}]`
      );
    }
    concatLabels.push(`[s${idx}]`);
  });

  const escapedAss = assPath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
  const filter = `${chains.join(';')};${concatLabels.join('')}concat=n=${subCount}:v=1:a=0,subtitles='${escapedAss}',format=yuv420p[outv]`;

  await runCmd(
    'ffmpeg',
    [
      '-y',
      '-threads',
      '2',
      ...inputs,
      '-filter_complex',
      filter,
      '-map',
      '[outv]',
      '-frames:v',
      String(exactFrames),
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '23',
      '-maxrate',
      '950k',
      '-bufsize',
      '1900k',
      '-video_track_timescale',
      '24000',
      outMp4,
    ],
    180000
  );
}

async function renderVerticalHostWarningClip(params: {
  browser: Browser;
  exactFrames: number;
  assets: PreparedAssets;
  assPath: string;
  outMp4: string;
  workDir: string;
}): Promise<void> {
  const { browser, exactFrames, assets, assPath, outMp4, workDir } = params;
  const badgePng = path.join(workDir, 'short_host_badge.png');
  const page = await browser.newPage({ viewport: { width: 920, height: 260 } });
  try {
    await page.setContent(
      `<!doctype html><html><head><style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { width: 920px; height: 260px; background: transparent; font-family: 'Montserrat', Arial, sans-serif; display: flex; align-items: center; justify-content: center; }
        .card {
          width: 880px; height: 224px; border-radius: 20px;
          background: rgba(7,10,18,0.9); border: 2px solid rgba(255,255,255,0.18); border-left: 14px solid #ef4444;
          padding: 24px 36px; display: flex; flex-direction: column; justify-content: center; gap: 8px;
          box-shadow: 0 24px 60px rgba(0,0,0,0.8);
        }
        .top { font-size: 26px; font-weight: 900; letter-spacing: 3px; color: #fde047; }
        .main { font-size: 56px; font-weight: 900; color: #ffffff; line-height: 1.04; }
        .acc { font-size: 26px; font-weight: 800; letter-spacing: 2px; color: #f87171; }
      </style></head><body>
        <div class="card">
          <div class="top">ASLI BUSINESS MODEL</div>
          <div class="main">95% FAIL · KIRAYE KA SHOW</div>
          <div class="acc">FULL VIDEO CHANNEL PAR UPLOAD HAI</div>
        </div>
      </body></html>`,
      { waitUntil: 'load' }
    );
    await page.screenshot({ path: badgePng, type: 'png', omitBackground: true });
  } finally {
    await page.close();
  }

  const durSec = exactFrames / FPS;
  const escapedAss = assPath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
  const fc =
    `[0:v]fps=${FPS},scale=1240:2040:force_original_aspect_ratio=increase,crop=${SW}:${SH}:x='min(120,n*2)':y='min(80,n*1)',setsar=1,vignette=PI/4[bg];` +
    `[1:v]fps=${FPS},scale=-1:1080,setsar=1[host];` +
    `[bg][host]overlay=x=(W-w)/2:y='680+sin(n*0.1)*7':shortest=1[sh];` +
    `[2:v]fps=${FPS},setsar=1[bd];` +
    `[sh][bd]overlay=x=80:y=230:shortest=1,setsar=1,subtitles='${escapedAss}',format=yuv420p[outv]`;

  await runCmd(
    'ffmpeg',
    [
      '-y',
      '-threads',
      '2',
      '-loop',
      '1',
      '-t',
      (durSec + 0.5).toFixed(2),
      '-i',
      assets.studioBgPan,
      '-loop',
      '1',
      '-t',
      (durSec + 0.5).toFixed(2),
      '-i',
      assets.hostAnchor.warning,
      '-loop',
      '1',
      '-t',
      (durSec + 0.5).toFixed(2),
      '-i',
      badgePng,
      '-filter_complex',
      fc,
      '-map',
      '[outv]',
      '-frames:v',
      String(exactFrames),
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '23',
      '-maxrate',
      '950k',
      '-bufsize',
      '1900k',
      '-video_track_timescale',
      '24000',
      outMp4,
    ],
    180000
  );
}

async function renderShortPortraitThumbnail(params: {
  browser: Browser;
  cinematicBg: string;
  outPath: string;
}): Promise<void> {
  const { browser, cinematicBg, outPath } = params;
  const bgUri = `data:image/jpeg;base64,${(await fs.readFile(cinematicBg)).toString('base64')}`;
  const page = await browser.newPage({ viewport: { width: SW, height: SH } });
  try {
    await page.setContent(
      `<!doctype html><html><head><style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { width: 1080px; height: 1920px; overflow: hidden; background: #04060b; font-family: 'Montserrat', 'Arial Black', Arial, sans-serif; }
        .bg {
          position: absolute; inset: 0;
          background: url('${bgUri}') 26% center / cover no-repeat;
          filter: contrast(1.08) saturate(1.1);
        }
        .vig {
          position: absolute; inset: 0;
          background:
            linear-gradient(180deg, rgba(4,7,14,0.88) 0%, rgba(4,7,14,0.28) 38%, rgba(4,7,14,0.15) 68%, rgba(4,7,14,0.92) 100%);
        }
        .top {
          position: absolute; top: 88px; left: 56px; right: 56px;
          display: flex; flex-direction: column; align-items: center; text-align: center;
        }
        .eyebrow {
          background: linear-gradient(90deg, #dc2626, #991b1b);
          color: #fff; font-size: 32px; font-weight: 900; letter-spacing: 3px;
          padding: 14px 30px; border-radius: 10px; border: 2px solid rgba(254,240,138,0.55);
          margin-bottom: 20px;
        }
        .w1 {
          font-size: 112px; font-weight: 900; color: #fff; line-height: 0.94;
          text-shadow: 0 10px 28px rgba(0,0,0,0.95);
        }
        .w2 {
          font-size: 168px; font-weight: 900; line-height: 0.92; margin-top: 6px;
          background: linear-gradient(180deg, #fef08a 10%, #facc15 55%, #f97316 100%);
          -webkit-background-clip: text; -webkit-text-fill-color: transparent;
          filter: drop-shadow(0 8px 0 #7f1d1d) drop-shadow(0 18px 38px rgba(239,68,68,0.72));
        }
        .bot {
          position: absolute; bottom: 96px; left: 56px; right: 56px;
          display: flex; flex-direction: column; align-items: center; gap: 18px;
        }
        .cta {
          background: linear-gradient(90deg, #facc15, #f97316);
          color: #090d16; font-size: 40px; font-weight: 900;
          padding: 20px 36px; border-radius: 14px;
          box-shadow: 0 18px 45px rgba(249,115,22,0.55);
          text-align: center;
        }
        .brand {
          font-size: 28px; font-weight: 900; letter-spacing: 4px; color: #f8fafc;
          background: rgba(6,10,18,0.88); border: 2px solid rgba(255,255,255,0.22);
          border-left: 8px solid #ef4444; padding: 12px 28px; border-radius: 8px;
        }
      </style></head><body>
        <div class="bg"></div>
        <div class="vig"></div>
        <div class="top">
          <div class="eyebrow">95% FAIL · FTC EXPOSED</div>
          <div class="w1">COURSE BECHO</div>
          <div class="w2">SCAM?!</div>
        </div>
        <div class="bot">
          <div class="cta">FULL VIDEO CHANNEL PAR HAI</div>
          <div class="brand">MR MEER OFFICIAL · SHORTS</div>
        </div>
      </body></html>`,
      { waitUntil: 'load' }
    );
    await page.screenshot({ path: outPath, type: 'jpeg', quality: 92 });
  } finally {
    await page.close();
  }
}

export async function produceFakeGuruHookShort(params: {
  job: ProductionJob;
  outputDir: string;
  workDir: string;
  updateJob: (progress: number, stage: string, message?: string) => void;
}): Promise<{ videoUrl: string; thumbnailUrl: string; downloadName: string; probe: ProductionJob['probe'] }> {
  const { job, outputDir, updateJob } = params;
  const workDir = `/tmp/mrmeer_fakeguru_short_${job.id}`;
  await fs.mkdir(workDir, { recursive: true });

  const browser = await chromium.launch({
    executablePath: '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });

  try {
    updateJob(10, 'Assets', 'Preparing Fake Guru cinema assets, Verified HD B-roll & Masked Host for 9:16 Short...');
    const assets = await prepareAssets(workDir);

    // Prefer the finished landscape Exposé thumbnail inside Beat 3's "Full Video on Channel" promo frame
    const outFiles = await fs.readdir(outputDir).catch(() => [] as string[]);
    const landscapeThumbFile = outFiles
      .filter((f) => /^mr-meer-official-landscape-[a-zA-Z0-9_-]+-thumb\.jpg$/.test(f))
      .sort()
      .pop();
    const fullThumbPath = landscapeThumbFile ? path.join(outputDir, landscapeThumbFile) : assets.cinematicThumbBg;
    const fullThumbDataUri = `data:image/jpeg;base64,${(await fs.readFile(fullThumbPath)).toString('base64')}`;

    updateJob(20, 'Natural Male Voice', 'Synthesizing 3 punchy Roman Urdu Short beats (Gemini Charon)...');
    const rawWavs = new Array<string>(SHORT_BEATS.length);
    const rawDurs = new Array<number>(SHORT_BEATS.length);

    for (let i = 0; i < SHORT_BEATS.length; i++) {
      const { buf: wavBuf, fromCache } = await synthesizeUniformBaritoneWav(SHORT_BEATS[i].text);
      const rawPath = path.join(workDir, `short_vo_raw_${i}.wav`);
      await fs.writeFile(rawPath, wavBuf);
      rawWavs[i] = rawPath;
      rawDurs[i] = (await probeMedia(rawPath)).durationSec;
      updateJob(20 + Math.round(((i + 1) / SHORT_BEATS.length) * 18), 'Natural Male Voice', `Short voice beat ${i + 1}/${SHORT_BEATS.length} ready (${rawDurs[i].toFixed(1)}s)`);
      if (!fromCache && i < SHORT_BEATS.length - 1) {
        await new Promise((r) => setTimeout(r, 350));
      }
    }

    const beatPauseSec = 0.16;
    const endPauseSec = 0.45;
    const gapsTotal = beatPauseSec * (SHORT_BEATS.length - 1) + endPauseSec;
    const rawSum = rawDurs.reduce((a, b) => a + b, 0);
    const minVoice = 22.0 - gapsTotal;
    const maxVoice = 28.0 - gapsTotal;
    let tempo = 1.0;
    if (rawSum > maxVoice) tempo = Math.min(1.18, rawSum / maxVoice);
    else if (rawSum < minVoice) tempo = Math.max(0.92, rawSum / minVoice);

    const normWavs: string[] = [];
    const beatVoiceDurs: number[] = [];
    const beatExactFrames: number[] = [];
    const timings: Array<{ startSec: number; cutDurSec: number; beat: ShortBeatSpec }> = [];
    let frameCursor = 0;

    for (let i = 0; i < SHORT_BEATS.length; i++) {
      const nw = path.join(workDir, `short_vo_norm_${i}.wav`);
      if (Math.abs(tempo - 1.0) > 0.015) {
        await runCmd('ffmpeg', ['-y', '-threads', '2', '-i', rawWavs[i], '-af', `atempo=${tempo.toFixed(3)}`, '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', nw]);
      } else {
        await fs.copyFile(rawWavs[i], nw);
      }
      const dur = (await probeMedia(nw)).durationSec;
      normWavs.push(nw);
      beatVoiceDurs.push(dur);

      const isLast = i === SHORT_BEATS.length - 1;
      const desiredSegDur = dur + (isLast ? endPauseSec : beatPauseSec);
      const exactFrames = Math.max(24, Math.round(desiredSegDur * FPS));
      const startSec = frameCursor / FPS;
      beatExactFrames.push(exactFrames);
      timings.push({ startSec, cutDurSec: exactFrames / FPS, beat: SHORT_BEATS[i] });
      frameCursor += exactFrames;
    }

    const contentDurSec = frameCursor / FPS;
    const thumbFrames = Math.max(3, Math.round(MR_MEER_LOCKED_SPEC.endPortraitThumbnailSec * FPS));
    const totalDurSec = contentDurSec + thumbFrames / FPS;

    updateJob(44, 'Audio Master', `Mastering ${totalDurSec.toFixed(1)}s tension BGM + SFX + uniform Pakistani male voice...`);
    const voiceInputs = timings.map((t, idx) => ({ path: normWavs[idx], startSec: t.startSec, gain: 1.72 }));
    const sfxInputs: Array<{ path: string; startSec: number; gain: number }> = [];
    timings.forEach((t) => {
      sfxInputs.push({ path: assets.sfx[t.beat.sfxOnStart], startSec: Math.max(0, t.startSec - 0.08), gain: 0.78 });
      sfxInputs.push({ path: assets.sfx[t.beat.sfxMid], startSec: Math.max(0, t.startSec + t.cutDurSec * 0.48), gain: 0.72 });
    });

    const voiceTrackWav = path.join(workDir, 'short_voice.wav');
    const sfxTrackWav = path.join(workDir, 'short_sfx.wav');
    const musicWav = path.join(workDir, 'short_music.wav');
    const mixedAudioWav = path.join(workDir, 'short_mixed.wav');

    await assembleStereoPcmTrack(voiceInputs, totalDurSec, voiceTrackWav);
    await assembleStereoPcmTrack(sfxInputs, totalDurSec, sfxTrackWav);
    await runCmd('ffmpeg', [
      '-y',
      '-threads',
      '2',
      '-stream_loop',
      '-1',
      '-i',
      assets.mus615,
      '-filter_complex',
      `[0:a]atrim=0:${totalDurSec.toFixed(2)},asetpts=PTS-STARTPTS,volume=0.86,afade=t=in:st=0:d=0.35,afade=t=out:st=${Math.max(0.5, totalDurSec - 1.4).toFixed(2)}:d=1.3[outm]`,
      '-map',
      '[outm]',
      '-ar',
      '44100',
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
      musicWav,
    ]);

    await runCmd('ffmpeg', [
      '-y',
      '-threads',
      '2',
      '-i',
      musicWav,
      '-i',
      voiceTrackWav,
      '-i',
      sfxTrackWav,
      '-filter_complex',
      MR_MEER_LOCKED_SPEC.dualDuckMixFilter,
      '-map',
      '[outa]',
      '-ar',
      '44100',
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
      mixedAudioWav,
    ]);

    const safeSlug = `mr-meer-official-short-${job.id}`;
    const finalFilename = `${safeSlug}.mp4`;
    const thumbFilename = `${safeSlug}-thumb.jpg`;
    const finalOutPath = path.join(outputDir, finalFilename);
    const thumbOutPath = path.join(outputDir, thumbFilename);

    updateJob(52, 'Portrait Thumbnail', 'Rendering high-CTR 9:16 portrait Short thumbnail...');
    await renderShortPortraitThumbnail({ browser, cinematicBg: assets.cinematicThumbBg, outPath: thumbOutPath });

    const cutsDir = path.join(workDir, 'cuts');
    await fs.mkdir(cutsDir, { recursive: true });
    const cutFiles: string[] = [];

    const makeShortAss = async (fileName: string, text: string, durSec: number): Promise<string> => {
      const p = path.join(cutsDir, fileName);
      const rawAss = generateAssSubtitles([{ text, startSec: 0, endSec: Math.max(0.4, durSec) }], SW, SH);
      // Raise MarginV to 300 so crisp outline captions stay cleanly above YouTube Shorts bottom title/subscribe overlay
      const adjusted = rawAss.replace(/,160,1$/m, ',300,1');
      await fs.writeFile(p, adjusted, 'utf8');
      return p;
    };

    // Beat 1: Split 55% AE Cold Open HUD + 45% Dynamic Vertical Montage
    updateJob(60, 'Vertical AE & Montage', 'Rendering Short Beat 1/3 (Hook HUD + Lambo/Laptop Montage)...');
    {
      const totalF = beatExactFrames[0];
      const fA = Math.round(totalF * 0.52);
      const fB = totalF - fA;
      const dA = fA / FPS;
      const dB = fB / FPS;
      const words = SHORT_BEATS[0].text.split(/\s+/);
      const splitIdx = Math.ceil(words.length * 0.54);
      const assA = await makeShortAss('b0_a.ass', words.slice(0, splitIdx).join(' '), Math.min(dA - 0.04, beatVoiceDurs[0] * 0.54));
      const assB = await makeShortAss('b0_b.ass', words.slice(splitIdx).join(' '), Math.min(dB - 0.04, beatVoiceDurs[0] * 0.46));

      const cutA = path.join(cutsDir, 'cut_00_a.mp4');
      const cutB = path.join(cutsDir, 'cut_00_b.mp4');
      await renderVerticalAeClip({
        browser,
        sceneId: 'ae_short_hook_hud',
        fullThumbDataUri,
        exactFrames: fA,
        assPath: assA,
        outMp4: cutA,
      });
      await renderVerticalMontageClip({
        shots: SHORT_BEATS[0].splitShots!,
        exactFrames: fB,
        assets,
        assPath: assB,
        outMp4: cutB,
      });
      cutFiles.push(cutA, cutB);
    }

    // Beat 2: Split 54% AE Reality Breakdown + 46% Vertical Studio Masked Host Warning
    updateJob(74, 'Vertical AE & Host', 'Rendering Short Beat 2/3 ($300 Lambo / $100 Jet Reality + Host)...');
    {
      const totalF = beatExactFrames[1];
      const fA = Math.round(totalF * 0.54);
      const fB = totalF - fA;
      const dA = fA / FPS;
      const dB = fB / FPS;
      const words = SHORT_BEATS[1].text.split(/\s+/);
      const splitIdx = Math.ceil(words.length * 0.55);
      const assA = await makeShortAss('b1_a.ass', words.slice(0, splitIdx).join(' '), Math.min(dA - 0.04, beatVoiceDurs[1] * 0.55));
      const assB = await makeShortAss('b1_b.ass', words.slice(splitIdx).join(' '), Math.min(dB - 0.04, beatVoiceDurs[1] * 0.45));

      const cutA = path.join(cutsDir, 'cut_01_a.mp4');
      const cutB = path.join(cutsDir, 'cut_01_b.mp4');
      await renderVerticalAeClip({
        browser,
        sceneId: 'ae_short_reality_expose',
        fullThumbDataUri,
        exactFrames: fA,
        assPath: assA,
        outMp4: cutA,
      });
      await renderVerticalHostWarningClip({
        browser,
        exactFrames: fB,
        assets,
        assPath: assB,
        outMp4: cutB,
        workDir,
      });
      cutFiles.push(cutA, cutB);
    }

    // Beat 3: Full Video On Channel Promo AE Card
    updateJob(86, 'Full Video CTA', 'Rendering Short Beat 3/3 (Full Video Channel Par Upload Hai CTA)...');
    {
      const totalF = beatExactFrames[2];
      const ass = await makeShortAss('b2.ass', SHORT_BEATS[2].text, Math.min(totalF / FPS - 0.08, beatVoiceDurs[2]));
      const cut = path.join(cutsDir, 'cut_02.mp4');
      await renderVerticalAeClip({
        browser,
        sceneId: 'ae_short_full_video_cta',
        fullThumbDataUri,
        exactFrames: totalF,
        assPath: ass,
        outMp4: cut,
      });
      cutFiles.push(cut);
    }

    // End 3-frame high-CTR portrait thumbnail lock
    const thumbClipMp4 = path.join(cutsDir, 'cut_99_thumb.mp4');
    await runCmd('ffmpeg', [
      '-y',
      '-threads',
      '2',
      '-loop',
      '1',
      '-i',
      thumbOutPath,
      '-vf',
      `scale=${SW}:${SH}:force_original_aspect_ratio=increase,crop=${SW}:${SH},setsar=1,fps=${FPS},format=yuv420p`,
      '-frames:v',
      String(thumbFrames),
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '18',
      '-video_track_timescale',
      '24000',
      thumbClipMp4,
    ]);
    cutFiles.push(thumbClipMp4);

    updateJob(94, 'Final Mux', 'Muxing 1080x1920 9:16 H.264 + AAC Short MP4...');
    const concatListPath = path.join(workDir, 'short_concat.txt');
    await fs.writeFile(concatListPath, cutFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');

    await runCmd(
      'ffmpeg',
      [
        '-y',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        concatListPath,
        '-i',
        mixedAudioWav,
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-shortest',
        '-movflags',
        '+faststart',
        finalOutPath,
      ],
      120000
    );

    const probe = await probeMedia(finalOutPath);
    if (probe.videoCodec !== 'h264' || probe.audioCodec !== 'aac' || probe.durationSec < 19 || probe.durationSec > 32) {
      throw new Error(`Short FFprobe verification failed: ${JSON.stringify(probe)}`);
    }

    await saveProjectCheckpoint({
      jobId: job.id,
      topic: job.title,
      categoryName: job.categoryName,
      format: '9:16',
      targetDurationLabel: '20–30 seconds',
      routeEndpoint: '/api/render-fake-guru-short',
      status: 'completed',
      progress: 100,
      stage: 'Verified & Ready',
      completedSteps: ['assets_verified', 'voice_ready', 'audio_mastered', 'thumbnail_ready', 'final_mp4_verified'],
      nextStep: 'Completed',
      beatCount: SHORT_BEATS.length,
      completedBeats: [0, 1, 2],
      workDir,
      seoPack: FAKE_GURU_SHORT_SEO_PACK,
      videoUrl: `/outputs/${finalFilename}`,
      thumbnailUrl: `/outputs/${thumbFilename}`,
      downloadName: finalFilename,
      durationSec: probe.durationSec,
      updatedAt: new Date().toISOString(),
    });

    updateJob(
      100,
      'Verified & Ready',
      `Rendered ${probe.durationSec.toFixed(1)}s 1080x1920 Fake Guru Hook Short with Full Video on Channel CTA & Portrait Thumbnail.`
    );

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
