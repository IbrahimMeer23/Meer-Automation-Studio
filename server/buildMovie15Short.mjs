import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const SW = 720;
const SH = 1280;
const FPS = 30;
const SR = 44100;
const COVER_INTRO_SEC = 0.10;
const SRC_DUR = 16.37;
const OUTRO_MIN_DUR = 4.50;
const MAIN_END = SRC_DUR;

const SRC_VIDEO = path.resolve('public/assets/aistudio/the-movie-that-took-15-years-to-make-1440-ytshorts.savetube.me_1649d4f2.mp4');
const USER_LOGO = path.resolve('public/assets/aistudio/file_0000000016609211a59f06f8cc93dc00_fa7770e2.png');
const RAW_COVER = path.resolve('src/assets/images/movie15_cover_thumb_1798191797784.jpg');

const WORK_DIR = path.resolve('.work/movie15');
const OUT_DIR = path.resolve('outputs');
const FINAL_MP4 = path.join(OUT_DIR, 'movie15-final.mp4');
const COVER_THUMB_HD = path.join(OUT_DIR, 'movie15-cover-thumb.jpg');
const COVER_THUMB_720 = path.join(WORK_DIR, 'cover_720.jpg');
const CHROME_EXEC = '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';

const BEATS = [
  {
    id: 'b1', startSec: 0.05, slotEndSec: 2.86,
    hi: 'इस मूवी को बनाने में पूरे 15 साल लगे हैं,',
    cap: 'Is movie ko banane mein poore 15 saal lage hain,',
    tag: '15 YEARS?!', tagColor: '#FACC15', tagText: '#090B0E',
  },
  {
    id: 'b2', startSec: 2.96, slotEndSec: 6.66,
    hi: 'क्योंकि ये दुनिया की आखिरी ऐसी मूवी है जिसे पूरी तरह इंसानी हाथों से बनाया गया है!',
    cap: 'Kyunki yeh duniya ki aakhri aisi movie hai, jise insaani haathon se banaya gaya hai!',
    tag: '100% HANDMADE', tagColor: '#10B981', tagText: '#051510',
  },
  {
    id: 'b3', startSec: 6.80, slotEndSec: 11.78,
    hi: 'दरअसल वाइल्डवुड मूवी के लिए आर्टिस्ट्स ने हर पपेट को फ्रेम बाय फ्रेम शूट किया था!',
    cap: 'Wildwood movie ke liye artists ne har puppet ko frame by frame shoot kiya!',
    tag: 'FRAME BY FRAME', tagColor: '#06B6D4', tagText: '#07111A',
  },
  {
    id: 'b4', startSec: 11.94, slotEndSec: 14.80,
    hi: 'यहाँ तक कि एक जायंट ईगल बनाने में इन्हें तीन हज़ार घंटे लगे!',
    cap: 'Yahaan tak ki ek giant eagle banane mein 3,000 ghante lage!',
    tag: '3,000 HOURS!', tagColor: '#F97316', tagText: '#FFFFFF',
  },
  {
    id: 'b5', startSec: 14.94, slotEndSec: 16.28,
    hi: 'सारा काम बिल्कुल असली है!',
    cap: 'Saara kaam bilkul asli hai!',
    tag: 'PURE MAGIC', tagColor: '#E11D48', tagText: '#FFFFFF',
  },
  {
    id: 'b6', startSec: 16.52, slotEndSec: 20.62,
    hi: 'ऐसे ही शॉकिंग फैक्ट्स के लिए मिस्टर मीर ऑफिशियल को अभी सब्सक्राइब और लाइक ज़रूर कर देना!',
    cap: 'Aise hi shocking facts ke liye Mr. Meer Official ko abhi Subscribe aur Like zaroor kar dena!',
    tag: '', tagColor: '#E11D48', tagText: '#FFFFFF',
  },
];

function runCmd(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += String(d)));
    p.stderr.on('data', (d) => (err += String(d)));
    p.on('error', reject);
    p.on('close', (c) => (c === 0 ? resolve({ out, err }) : reject(new Error(`${cmd} ${c}: ${err.slice(-400)}`))));
  });
}

async function getDur(f) {
  const { out } = await runCmd('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', f]);
  return parseFloat(out.trim()) || 0;
}

function pcmToWav(pcm, sr = 24000) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

async function writeStereoWav(L, R, outPath) {
  const n = L.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  let off = 44;
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), off);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), off + 2);
    off += 4;
  }
  await fs.writeFile(outPath, buf);
}

async function recordLiveBeats(apiKey) {
  const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${apiKey}`;
  return new Promise((resolve, reject) => {
    const out = [];
    let idx = -1, chunks = [];
    const ws = new WebSocket(wsUrl);
    const kill = setTimeout(() => { try { ws.close(); } catch {} reject(new Error('WS timeout')); }, 120000);
    const next = () => {
      idx++;
      if (idx >= BEATS.length) { clearTimeout(kill); try { ws.close(); } catch {} resolve(out); return; }
      chunks = [];
      ws.send(JSON.stringify({
        clientContent: {
          turns: [{ role: 'user', parts: [{ text: `Read ONLY this exact Hindi line briskly and clearly word-for-word:\n${BEATS[idx].hi}` }] }],
          turnComplete: true,
        },
      }));
    };
    ws.onopen = () => {
      ws.send(JSON.stringify({
        setup: {
          model: 'models/gemini-4-live',
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } } },
          },
          systemInstruction: {
            parts: [{ text: 'You are a crisp, energetic Hindi/Urdu YouTube Shorts narrator. For each message, speak ONLY the exact sentence word-for-word at a lively, punchy documentary pace with zero extra words, zero intro, zero outro.' }],
          },
        },
      }));
    };
    ws.onmessage = async (ev) => {
      const txt = typeof ev.data === 'string' ? ev.data : await ev.data.text();
      const msg = JSON.parse(txt);
      if (msg.setupComplete) { next(); return; }
      for (const p of msg.serverContent?.modelTurn?.parts || []) {
        if (p.inlineData?.data) chunks.push(Buffer.from(p.inlineData.data, 'base64'));
      }
      if (msg.serverContent?.turnComplete) {
        const buf = Buffer.concat(chunks);
        console.log(`[VOICE] ${BEATS[idx].id} captured: ${(buf.length / 48000).toFixed(2)}s`);
        out.push(buf);
        next();
      }
    };
    ws.onerror = (e) => { clearTimeout(kill); reject(new Error(e.message || 'WS error')); };
    ws.onclose = (ev) => { if (out.length < BEATS.length) { clearTimeout(kill); reject(new Error(`WS closed early ${ev.code}`)); } };
  });
}

function buildChunks(text, startSec, endSec) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const chunks = [];
  for (let i = 0; i < words.length; i += 4) chunks.push(words.slice(i, i + 4).join(' '));
  const totalChars = chunks.reduce((a, c) => a + c.length, 0) || 1;
  let cur = startSec;
  const span = Math.max(0.4, endSec - startSec);
  return chunks.map((txt, idx) => {
    const dur = span * (txt.length / totalChars);
    const s = cur, e = idx === chunks.length - 1 ? endSec : cur + dur;
    cur = e;
    return { text: txt, start: s, end: e };
  });
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY || '';
  if (!apiKey) throw new Error('GEMINI_API_KEY missing');
  await fs.mkdir(WORK_DIR, { recursive: true });
  await fs.mkdir(OUT_DIR, { recursive: true });

  await runCmd('ffmpeg', ['-nostdin', '-y', '-i', RAW_COVER, '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920', '-q:v', '2', COVER_THUMB_HD]);
  await runCmd('ffmpeg', ['-nostdin', '-y', '-i', RAW_COVER, '-vf', 'scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280', '-q:v', '2', COVER_THUMB_720]);
  console.log('[COVER] Exported 1080x1920 + 720x1280 cover thumbnails');

  const t0 = Date.now();
  const pcms = await recordLiveBeats(apiKey);
  console.log(`[VOICE] Recorded ${pcms.length} beats in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

  const meta = [];
  let prevEnd = 0;
  for (let i = 0; i < BEATS.length; i++) {
    const b = BEATS[i];
    const rawW = path.join(WORK_DIR, `${b.id}_raw.wav`);
    const trimW = path.join(WORK_DIR, `${b.id}_trim.wav`);
    const normW = path.join(WORK_DIR, `${b.id}_norm.wav`);
    await fs.writeFile(rawW, pcmToWav(pcms[i], 24000));
    await runCmd('ffmpeg', [
      '-nostdin', '-y', '-i', rawW,
      '-af', 'silenceremove=start_periods=1:start_threshold=-38dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-38dB:start_silence=0.04,areverse',
      '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', trimW,
    ]);
    const trimDur = await getDur(trimW);
    const startSec = Math.max(b.startSec, prevEnd + 0.05);
    const slotDur = Math.max(0.95, b.slotEndSec - startSec);
    const tempo = Math.max(0.95, Math.min(1.62, trimDur / slotDur));
    await runCmd('ffmpeg', ['-nostdin', '-y', '-i', trimW, '-af', `atempo=${tempo.toFixed(3)}`, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', normW]);
    const outDur = await getDur(normW);
    const endSec = startSec + outDur;
    prevEnd = endSec;
    console.log(`[SYNC] ${b.id}: ${trimDur.toFixed(2)}s -> ${slotDur.toFixed(2)}s (${tempo.toFixed(2)}x) [${startSec.toFixed(2)} - ${endSec.toFixed(2)}]`);
    meta.push({ ...b, startSec, endSec, dur: outDur, wavPath: normW });
  }

  const contentDurSec = Math.max(SRC_DUR + OUTRO_MIN_DUR, prevEnd + 0.35);
  const outroDur = contentDurSec - MAIN_END;
  const totalDurSec = contentDurSec + COVER_INTRO_SEC;
  const outroFrames = Math.round(outroDur * FPS);

  const voiceTrack = path.join(WORK_DIR, 'voice_track.wav');
  {
    const args = ['-nostdin', '-y', '-f', 'lavfi', '-t', contentDurSec.toFixed(3), '-i', `anullsrc=r=${SR}:cl=stereo`];
    const parts = [], labels = ['[0:a]'];
    meta.forEach((m, i) => {
      args.push('-i', m.wavPath);
      const ms = Math.round(m.startSec * 1000);
      parts.push(`[${i + 1}:a]adelay=${ms}|${ms}[v${i}]`);
      labels.push(`[v${i}]`);
    });
    args.push('-filter_complex', `${parts.join(';')};${labels.join('')}amix=inputs=${labels.length}:duration=first:normalize=0,alimiter=limit=0.96[out]`, '-map', '[out]', '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', voiceTrack);
    await runCmd('ffmpeg', args);
  }

  let seed = 48127;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 0xffffffff) * 2 - 1; };
  const mkSfx = async (name, durSec, fn) => {
    const n = Math.floor(SR * durSec);
    const L = new Float32Array(n), R = new Float32Array(n);
    for (let i = 0; i < n; i++) { const [a, b] = fn(i / SR, i / Math.max(1, n - 1)); L[i] = a; R[i] = b; }
    const p = path.join(WORK_DIR, `s_${name}.wav`);
    await writeStereoWav(L, R, p);
    return p;
  };
  const whoosh = await mkSfx('whoosh', 0.30, (t, p) => { const s = (rand() * 0.36 + Math.sin(2 * Math.PI * (280 - p * 140) * t) * 0.22) * Math.sin(p * Math.PI) * 0.45; return [s, s * 0.92]; });
  const pop = await mkSfx('pop', 0.12, (t) => { const s = Math.sin(2 * Math.PI * (520 - t * 2200) * t) * Math.exp(-t * 42) * 0.48; return [s, s]; });
  const chime = await mkSfx('chime', 0.70, (t, p) => { const s = (Math.sin(2 * Math.PI * 660 * t) * 0.30 + Math.sin(2 * Math.PI * 990 * t) * 0.16) * Math.min(1, p * 35) * Math.exp(-p * 4.5); return [s, s]; });
  const click = await mkSfx('click', 0.14, (t) => { const s = (Math.sin(2 * Math.PI * 1650 * t) * 0.52 + rand() * 0.42) * Math.exp(-t * 68); return [s, s]; });
  const ding = await mkSfx('ding', 0.90, (t, p) => { const s = (Math.sin(2 * Math.PI * 1318 * t) * 0.40 + Math.sin(2 * Math.PI * 1975 * t) * 0.22) * Math.min(1, p * 40) * Math.exp(-p * 3.8); return [s, s]; });

  const sfxCues = [
    [whoosh, 2.90, 0.54], [whoosh, 6.73, 0.54], [whoosh, 11.86, 0.58], [pop, 12.18, 0.42], [whoosh, 14.87, 0.50],
    [chime, MAIN_END + 0.08, 0.68], [click, MAIN_END + outroDur * 0.52, 0.95], [ding, MAIN_END + outroDur * 0.55, 0.85],
  ];
  const sfxTrack = path.join(WORK_DIR, 'sfx_track.wav');
  {
    const args = ['-nostdin', '-y', '-f', 'lavfi', '-t', contentDurSec.toFixed(3), '-i', `anullsrc=r=${SR}:cl=stereo`];
    const parts = [], labels = ['[0:a]'];
    sfxCues.forEach(([p, st, g], i) => {
      args.push('-i', p);
      const ms = Math.max(0, Math.round(st * 1000));
      parts.push(`[${i + 1}:a]adelay=${ms}|${ms},volume=${g}[s${i}]`);
      labels.push(`[s${i}]`);
    });
    args.push('-filter_complex', `${parts.join(';')};${labels.join('')}amix=inputs=${labels.length}:duration=first:normalize=0,alimiter=limit=0.96[out]`, '-map', '[out]', '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', sfxTrack);
    await runCmd('ffmpeg', args);
  }

  const finalAudio = path.join(WORK_DIR, 'final_audio.wav');
  await runCmd('ffmpeg', [
    '-nostdin', '-y', '-i', SRC_VIDEO, '-i', voiceTrack, '-i', sfxTrack,
    '-filter_complex',
    '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,pan=stereo|c0=c0-c1|c1=c1-c0,highpass=f=90,lowpass=f=9500,volume=2.8,alimiter=limit=0.72[bg_side];' +
    `[bg_side]apad=whole_dur=${contentDurSec.toFixed(3)},afade=t=out:st=16.0:d=0.6,volume=0.58,aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[bg_pad];` +
    '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=2[vsc][vmix];' +
    '[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.90[sfx];' +
    '[bg_pad][sfx]amix=inputs=2:duration=longest:normalize=0,aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[bed];' +
    '[bed][vsc]sidechaincompress=threshold=0.025:ratio=2.8:attack=10:release=180[bed_duck];' +
    `[vmix][bed_duck]amix=inputs=2:duration=first:dropout_transition=1:normalize=0,adelay=100|100,apad=whole_dur=${totalDurSec.toFixed(3)},loudnorm=I=-14:TP=-1.0:LRA=7[aout]`,
    '-map', '[aout]', '-t', totalDurSec.toFixed(3), '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', finalAudio,
  ]);
  console.log(`[AUDIO] Mastered -14 LUFS audio (+100ms cover intro): ${totalDurSec.toFixed(2)}s`);

  const lastFrame = path.join(WORK_DIR, 'last_frame.jpg');
  await runCmd('ffmpeg', ['-nostdin', '-y', '-ss', '16.0', '-i', SRC_VIDEO, '-frames:v', '1', '-q:v', '2', lastFrame]);
  const lastBgUri = `data:image/jpeg;base64,${(await fs.readFile(lastFrame)).toString('base64')}`;
  const logoB64 = `data:image/png;base64,${(await fs.readFile(USER_LOGO)).toString('base64')}`;

  const browser = await chromium.launch({
    executablePath: CHROME_EXEC, headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--renderer-process-limit=1', '--js-flags=--max-old-space-size=256'],
  });
  const circlePng = path.join(WORK_DIR, 'meer_circle_98.png');
  const wmPng = path.join(WORK_DIR, 'meer_wm.png');
  const outroMp4 = path.join(WORK_DIR, 'outro.mp4');
  try {
    const cp = await browser.newPage({ viewport: { width: 120, height: 120 }, deviceScaleFactor: 1 });
    await cp.setContent(`<!DOCTYPE html><html><body style="margin:0;background:transparent;width:120px;height:120px;display:flex;align-items:center;justify-content:center;"><div style="width:98px;height:98px;border-radius:50%;overflow:hidden;border:3px solid #EF4444;box-shadow:0 4px 14px rgba(0,0,0,0.85),0 0 0 2px rgba(255,255,255,0.22);background:#000;"><img src="${logoB64}" style="width:100%;height:100%;object-fit:cover;transform:scale(1.04);"/></div></body></html>`, { waitUntil: 'load' });
    await cp.screenshot({ path: circlePng, omitBackground: true });
    await cp.close();

    const wp = await browser.newPage({ viewport: { width: 260, height: 42 }, deviceScaleFactor: 1 });
    await wp.setContent(`<!DOCTYPE html><html><body style="margin:0;background:transparent;width:260px;height:42px;display:flex;align-items:center;justify-content:center;font-family:'Noto Sans','DejaVu Sans',Arial,sans-serif;"><div style="display:flex;align-items:center;gap:7px;padding:4px 14px;border-radius:999px;background:rgba(8,10,16,0.82);border:1.5px solid rgba(255,255,255,0.32);box-shadow:0 3px 10px rgba(0,0,0,0.8);"><span style="width:7px;height:7px;border-radius:50%;background:#EF4444;display:inline-block;"></span><span style="font-size:15px;font-weight:900;letter-spacing:1.3px;color:rgba(255,255,255,0.96);white-space:nowrap;">MR. MEER OFFICIAL</span></div></body></html>`, { waitUntil: 'load' });
    await wp.screenshot({ path: wmPng, omitBackground: true });
    await wp.close();

    const b6 = meta[5];
    const b6Chunks = buildChunks(b6.cap, b6.startSec - MAIN_END, b6.endSec - MAIN_END);
    const outroHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
      *{box-sizing:border-box;margin:0;padding:0;}
      html,body{width:${SW}px;height:${SH}px;overflow:hidden;background:#070a12;font-family:'Noto Sans','DejaVu Sans',Arial,sans-serif;}
      #stage{position:relative;width:${SW}px;height:${SH}px;overflow:hidden;background:#070a12;}
      #bgImg{position:absolute;inset:-40px;width:${SW+80}px;height:${SH+80}px;object-fit:cover;filter:blur(22px) brightness(0.42) saturate(1.35);}
      #grad{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 44%,rgba(239,68,68,0.24) 0%,rgba(7,10,18,0.70) 65%,rgba(4,6,12,0.94) 100%);}
      #fx{position:absolute;inset:0;width:${SW}px;height:${SH}px;z-index:10;}
      #card{position:absolute;left:50%;top:45%;transform:translate(-50%,-50%);width:620px;padding:44px 32px 46px;border-radius:36px;z-index:20;background:rgba(15,23,42,0.78);backdrop-filter:blur(16px);border:2px solid rgba(255,255,255,0.18);box-shadow:0 28px 80px rgba(0,0,0,0.80);display:flex;flex-direction:column;align-items:center;gap:22px;text-align:center;}
      #logo{width:136px;height:136px;border-radius:50%;overflow:hidden;border:4px solid #EF4444;box-shadow:0 0 0 4px rgba(250,204,21,0.35),0 14px 32px rgba(0,0,0,0.8);background:#000;}
      #logo img{width:100%;height:100%;object-fit:cover;transform:scale(1.04);}
      #ch{font-weight:900;font-size:30px;letter-spacing:2px;color:#F8FAFC;}
      #hl{font-weight:900;font-size:40px;line-height:1.15;color:#FFF;text-transform:uppercase;}
      #hl span{color:#FACC15;}
      #btn{display:flex;align-items:center;gap:14px;padding:20px 52px;border-radius:999px;background:#E11D48;color:#FFF;font-weight:900;font-size:44px;letter-spacing:2px;white-space:nowrap;box-shadow:0 16px 40px rgba(225,29,72,0.55);}
      #bell{display:inline-block;font-size:40px;transform-origin:50% 10%;}
      #row{display:flex;gap:18px;font-weight:800;font-size:26px;color:#E2E8F0;}
      .pill{padding:10px 22px;border-radius:999px;background:rgba(255,255,255,0.10);border:1.5px solid rgba(255,255,255,0.18);}
      #cur{position:absolute;width:62px;height:62px;left:500px;top:620px;z-index:35;filter:drop-shadow(0 6px 12px rgba(0,0,0,0.9));}
      #cap{position:absolute;left:36px;right:36px;bottom:96px;z-index:40;text-align:center;font-weight:900;font-size:38px;line-height:1.22;color:#FFF;text-shadow:0 4px 14px rgba(0,0,0,0.95),0 2px 0 #000;}
      .cw{display:inline-block;margin:0 4px;}.ca{color:#FACC15;transform:scale(1.08);}
    </style></head><body><div id="stage"><img id="bgImg" src="${lastBgUri}"/><div id="grad"></div><canvas id="fx" width="${SW}" height="${SH}"></canvas>
      <div id="card"><div id="logo"><img src="${logoB64}"/></div><div id="ch">MR. MEER OFFICIAL</div><div id="hl">AUR <span>SHOCKING</span> FACTS<br/>KE LIYE!</div><div id="btn"><span id="st">SUBSCRIBE</span><span id="bell">🔔</span></div><div id="row"><div class="pill" id="lp">👍 LIKE</div><div class="pill">💬 COMMENT</div></div></div>
      <svg id="cur" viewBox="0 0 24 24"><path d="M5 3l14 9-6.5 1.8L16 20l-2.6 1.2L10 15l-5 4V3z" fill="#FFF" stroke="#090D16" stroke-width="1.6" stroke-linejoin="round"/></svg>
      <div id="cap"><span id="cl"></span></div></div>
      <script>
        const __c=${JSON.stringify(b6Chunks)};
        const ctx=document.getElementById('fx').getContext('2d');
        const pts=[];for(let i=0;i<36;i++)pts.push({x0:360+((i%9)-4)*52,y0:620,vx:(((i*73)%100)-50)*6.5,vy:-170-((i*41)%340),col:['#FACC15','#FB7185','#38BDF8','#FFF','#F97316'][i%5],sz:6+(i%6)*2.5,h:i%6===0});
        const eb=x=>1+2.70158*Math.pow(x-1,3)+1.70158*Math.pow(x-1,2);
        window.__setFrameTime=(t,d)=>{
          const p=Math.max(0,Math.min(1,t/Math.max(0.01,d)));
          document.getElementById('bgImg').style.transform='scale('+(1.04+p*0.08).toFixed(4)+')';
          const c=document.getElementById('card'),e=Math.min(1,p/0.14);
          c.style.opacity=String(e);c.style.transform='translate(-50%,-50%) scale('+(0.78+0.22*eb(e)).toFixed(3)+')';
          const btn=document.getElementById('btn'),st=document.getElementById('st'),bell=document.getElementById('bell'),cur=document.getElementById('cur'),lp=document.getElementById('lp');
          const cl=p>=0.52;
          btn.style.transform='scale('+((p>=0.50&&p<0.56)?0.88:(cl?1:(1+Math.sin(t*7.5)*0.04))).toFixed(3)+')';
          const cp=Math.min(1,Math.max(0,(p-0.22)/0.28));
          cur.style.left=(560-cp*190+(cl?(p-0.52)*16:0)).toFixed(1)+'px';
          cur.style.top=(920-cp*245+(cl?(p-0.52)*12:0)).toFixed(1)+'px';
          if(cl){btn.style.background='#1E293B';btn.style.boxShadow='0 0 0 4px #FACC15,0 18px 46px rgba(250,204,21,0.38)';st.textContent='SUBSCRIBED';bell.style.transform='rotate('+(Math.sin((p-0.52)*56)*Math.max(0,1-(p-0.52)*2.8)*30).toFixed(1)+'deg)';lp.style.background='rgba(250,204,21,0.22)';lp.style.borderColor='#FACC15';lp.style.color='#FACC15';}
          else{btn.style.background='#E11D48';st.textContent='SUBSCRIBE';bell.style.transform='rotate(0deg)';}
          ctx.clearRect(0,0,${SW},${SH});
          for(let i=0;i<14;i++){ctx.fillStyle='rgba(250,204,21,0.24)';ctx.beginPath();ctx.arc((i*157+Math.sin(t*0.9+i)*40)%${SW},(i*211-t*38+1600)%${SH},4+(i%4)*3,0,Math.PI*2);ctx.fill();}
          if(cl){const bp=Math.min(1,(p-0.52)/0.48);for(const pt of pts){const x=pt.x0+pt.vx*bp,y=pt.y0+pt.vy*bp+420*bp*bp;ctx.globalAlpha=Math.max(0,1-bp*1.15);if(pt.h){ctx.font=(24+pt.sz)+'px serif';ctx.fillText('❤️',x,y);}else{ctx.fillStyle=pt.col;ctx.fillRect(x,y,pt.sz,pt.sz*1.5);}}ctx.globalAlpha=1;}
          if(p>=0.52&&p<0.78){const rp=(p-0.52)/0.26;ctx.strokeStyle='rgba(250,204,21,'+((1-rp)*0.85).toFixed(3)+')';ctx.lineWidth=6*(1-rp);ctx.beginPath();ctx.arc(360,660,80+rp*260,0,Math.PI*2);ctx.stroke();}
          const el=document.getElementById('cl');
          if(el&&__c.length){let a=__c.find(x=>t>=x.start-0.05&&t<=x.end+0.2)||__c[__c.length-1];const w=a.text.split(' '),fi=Math.min(w.length-1,Math.floor(Math.max(0,Math.min(1,(t-a.start)/Math.max(0.05,a.end-a.start)))*w.length));el.innerHTML=w.map((z,i)=>'<span class="cw '+(i===fi?'ca':'')+'">'+z+'</span>').join(' ');}
        };
      </script></body></html>`;

    const page = await browser.newPage({ viewport: { width: SW, height: SH }, deviceScaleFactor: 1 });
    await page.setContent(outroHtml, { waitUntil: 'load' });
    await new Promise((resolve, reject) => {
      const ff = spawn('ffmpeg', [
        '-nostdin', '-y', '-threads', '2',
        '-framerate', String(FPS), '-f', 'image2pipe', '-vcodec', 'mjpeg', '-i', 'pipe:0',
        '-vf', 'setsar=1,format=yuv420p', '-frames:v', String(outroFrames), '-r', String(FPS),
        '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '20',
        '-video_track_timescale', '30000', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', outroMp4,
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
        } catch (e) { ff.kill('SIGKILL'); reject(e); }
      })();
    });
    console.log(`[OUTRO] Rendered ${outroFrames}f (${outroDur.toFixed(2)}s)`);
  } finally {
    await browser.close();
  }

  const introMp4 = path.join(WORK_DIR, 'intro.mp4');
  await runCmd('ffmpeg', [
    '-nostdin', '-y', '-threads', '2', '-loop', '1', '-i', COVER_THUMB_720,
    '-vf', 'scale=720:1280,setsar=1,format=yuv420p', '-frames:v', '3', '-r', String(FPS),
    '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '20',
    '-video_track_timescale', '30000', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', introMp4,
  ]);
  console.log('[INTRO] Rendered 0.10s cover start-frame intro');

  const fontPath = '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf';
  const esc = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, '\u2019').replace(/:/g, '\\:').replace(/%/g, '\\%');
  const drawFilters = [];
  for (const b of meta.slice(0, 5)) {
    if (b.tag) {
      drawFilters.push(`drawtext=fontfile='${fontPath}':text='${esc(b.tag)}':fontcolor=${b.tagText}:fontsize=34:box=1:boxcolor=${b.tagColor}@0.95:boxborderw=11:x=(w-text_w)/2:y=32:enable='between(t,${b.startSec.toFixed(2)},${b.slotEndSec.toFixed(2)})'`);
    }
    for (const ch of buildChunks(b.cap, b.startSec, b.endSec)) {
      drawFilters.push(`drawtext=fontfile='${fontPath}':text='${esc(ch.text)}':fontcolor=white:fontsize=34:borderw=4:bordercolor=black:shadowcolor=black@0.85:shadowx=2:shadowy=3:x=(w-text_w)/2:y=1192:enable='between(t,${ch.start.toFixed(2)},${ch.end.toFixed(2)})'`);
    }
  }

  const mainGraded = path.join(WORK_DIR, 'main_graded.mp4');
  const fcMain = [
    '[0:v]delogo=x=296:y=916:w=128:h=30:show=0,eq=contrast=1.12:brightness=-0.01:saturation=1.22,colorchannelmixer=rr=1.04:gg=1.00:bb=1.04:rb=0.02:br=-0.02,unsharp=3:3:0.50[v0]',
    '[v0][1:v]overlay=7:53:format=auto[v1]',
    '[v1][2:v]overlay=230:911:format=auto[v2]',
    `[v2]pad=720:1280:0:100:color=#070a10,${drawFilters.join(',')},setsar=1,format=yuv420p[vout]`,
  ].join(';');
  await runCmd('ffmpeg', [
    '-nostdin', '-y', '-threads', '2', '-i', SRC_VIDEO, '-i', circlePng, '-i', wmPng,
    '-filter_complex', fcMain, '-map', '[vout]', '-t', MAIN_END.toFixed(3), '-r', String(FPS), '-an',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '20',
    '-video_track_timescale', '30000', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', mainGraded,
  ]);
  console.log('[MAIN] Circle logo + MR. MEER OFFICIAL watermark + grade + captions ready!');

  const concatTxt = path.join(WORK_DIR, 'concat.txt');
  await fs.writeFile(concatTxt, `file '${introMp4}'\nfile '${mainGraded}'\nfile '${outroMp4}'\n`);
  const silentFull = path.join(WORK_DIR, 'silent_full.mp4');
  await runCmd('ffmpeg', ['-nostdin', '-y', '-f', 'concat', '-safe', '0', '-i', concatTxt, '-c', 'copy', silentFull]);

  await runCmd('ffmpeg', [
    '-nostdin', '-y', '-threads', '2',
    '-i', silentFull, '-i', finalAudio, '-i', COVER_THUMB_HD,
    '-map', '0:v:0', '-map', '1:a:0', '-map', '2:v:0',
    '-c:v:0', 'copy',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-ac', '2',
    '-c:v:1', 'mjpeg', '-disposition:v:1', 'attached_pic',
    '-movflags', '+faststart', '-t', totalDurSec.toFixed(3),
    FINAL_MP4,
  ]);
  console.log(`[FINAL] READY: ${FINAL_MP4} (${totalDurSec.toFixed(2)}s)`);
}

main().catch((e) => { console.error('[FATAL]', e); process.exit(1); });
