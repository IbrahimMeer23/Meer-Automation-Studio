import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const SW = 720;
const SH = 1280;
const FPS = 30;
const SR = 44100;
const COVER_INTRO_SEC = 0.10;
const SRC_DUR = 44.28;
const TOTAL_DUR = SRC_DUR + COVER_INTRO_SEC;

// Transparent PNG-style animated Subscribe button overlay ONLY near the end!
const SUB_START_SEC = 40.70;
const SUB_DUR_SEC = 3.20;
const SUB_FRAMES = Math.round(SUB_DUR_SEC * FPS); // 96 frames
const SUB_W = 420;
const SUB_H = 128;

const SRC_VIDEO = path.resolve('public/assets/aistudio/videoplayback_658e60d5.mp4');
const USER_LOGO = path.resolve('public/assets/aistudio/file_0000000016609211a59f06f8cc93dc00_fa7770e2.png');
const RAW_COVER = path.resolve('src/assets/images/thrust_ssc_cover_thumb_1798291501216.jpg');

const WORK_DIR = path.resolve('.work/thrust');
const OUT_DIR = path.resolve('outputs');
const FINAL_MP4 = path.join(OUT_DIR, 'thrust-ssc-final.mp4');
const COVER_THUMB_HD = path.join(OUT_DIR, 'thrust-ssc-cover-thumb.jpg');
const COVER_THUMB_720 = path.join(WORK_DIR, 'cover_720.jpg');
const CHROME_EXEC = '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';

// Exact shot-locked Hindi beats matching the 44.28s visual story (NO Subscribe spoken in voiceover!)
const BEATS = [
  {
    id: 'b1', startSec: 0.06, slotEndSec: 4.85,
    hi: 'अगर आपको BMW पसंद नहीं है, तो इस वीडियो को अभी स्किप कर दो!',
    cap: 'Agar aapko BMW pasand nahi hai, toh video abhi skip kar do!',
    tag: 'BMW HATERS!', tagColor: '#FACC15', tagText: '#090B0E',
  },
  {
    id: 'b2', startSec: 5.05, slotEndSec: 9.55,
    hi: 'क्योंकि एक वक्त ऐसा कारनामा हुआ था जिसे देखकर हर हेटर की जलने वाली है!',
    cap: 'Kyunki aisa karnama hua tha jise dekh kar haters ki jalne wali hai!',
    tag: 'WAIT FOR IT!', tagColor: '#E11D48', tagText: '#FFFFFF',
  },
  {
    id: 'b3', startSec: 9.75, slotEndSec: 14.80,
    hi: 'थ्रस्ट एसएससी नाम की इस कार के नाम दुनिया की सबसे तेज़ लैंड व्हीकल का रिकॉर्ड है!',
    cap: 'ThrustSSC ke naam duniya ki sabse tez land vehicle ka record hai!',
    tag: 'THRUST SSC', tagColor: '#06B6D4', tagText: '#07111A',
  },
  {
    id: 'b4', startSec: 14.95, slotEndSec: 21.65,
    hi: 'ये कोई नॉर्मल कार नहीं थी — इसमें एक नहीं, बल्कि दो रोल्स रॉयस फाइटर जेट इंजन लगे थे!',
    cap: 'Yeh normal car nahi — ismein 2 Rolls-Royce fighter jet engine lage the!',
    tag: '2 JET ENGINES!', tagColor: '#F97316', tagText: '#FFFFFF',
  },
  {
    id: 'b5', startSec: 21.85, slotEndSec: 29.75,
    hi: 'साल 1997 में अमेरिका के ब्लैक रॉक डेजर्ट में इसने बारह सौ सत्ताईस किलोमीटर प्रति घंटा की स्पीड टच की!',
    cap: '1997 mein Black Rock Desert mein 1,227 km/h ki speed touch ki!',
    tag: '1,227 KM/H!', tagColor: '#FACC15', tagText: '#090B0E',
  },
  {
    id: 'b6', startSec: 29.95, slotEndSec: 36.75,
    hi: 'सिर्फ वर्ल्ड रिकॉर्ड ही नहीं, बल्कि इसने ज़मीन पर ही साउंड बैरियर को भी तोड़ दिया!',
    cap: 'Sirf record nahi, isne zameen par hi sound barrier tod diya!',
    tag: 'SOUND BARRIER!', tagColor: '#10B981', tagText: '#051510',
  },
  {
    id: 'b7', startSec: 36.95, slotEndSec: 40.95,
    hi: 'मगर एक सवाल — इतनी तेज़ कार की रिकॉर्डिंग आखिर कौन कर रहा था?!',
    cap: 'Magar ek sawal — itni tez car ki recording kaun kar raha tha?!',
    tag: 'WHO FILMED IT?!', tagColor: '#A855F7', tagText: '#FFFFFF',
  },
];

function runCmd(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += String(d)));
    p.stderr.on('data', (d) => (err += String(d)));
    p.on('error', reject);
    p.on('close', (c) => (c === 0 ? resolve({ out, err }) : reject(new Error(`${cmd} ${c}: ${err.slice(-450)}`))));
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
    const kill = setTimeout(() => { try { ws.close(); } catch {} reject(new Error('WS timeout')); }, 150000);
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
    const slotDur = Math.max(1.2, b.slotEndSec - startSec);
    const tempo = Math.max(0.95, Math.min(1.52, trimDur / slotDur));
    await runCmd('ffmpeg', ['-nostdin', '-y', '-i', trimW, '-af', `atempo=${tempo.toFixed(3)}`, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', normW]);
    const outDur = await getDur(normW);
    const endSec = startSec + outDur;
    prevEnd = endSec;
    console.log(`[SYNC] ${b.id}: ${trimDur.toFixed(2)}s -> ${slotDur.toFixed(2)}s (${tempo.toFixed(2)}x) [${startSec.toFixed(2)} - ${endSec.toFixed(2)}]`);
    meta.push({ ...b, startSec, endSec, dur: outDur, wavPath: normW });
  }

  const voiceTrack = path.join(WORK_DIR, 'voice_track.wav');
  {
    const args = ['-nostdin', '-y', '-f', 'lavfi', '-t', SRC_DUR.toFixed(3), '-i', `anullsrc=r=${SR}:cl=stereo`];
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

  // Crisp subtle Foley SFX (whoosh on cuts, sonic boom bass drop, click + bell on transparent Subscribe button!)
  let seed = 91823;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 0xffffffff) * 2 - 1; };
  const mkSfx = async (name, durSec, fn) => {
    const n = Math.floor(SR * durSec);
    const L = new Float32Array(n), R = new Float32Array(n);
    for (let i = 0; i < n; i++) { const [a, b] = fn(i / SR, i / Math.max(1, n - 1)); L[i] = a; R[i] = b; }
    const p = path.join(WORK_DIR, `s_${name}.wav`);
    await writeStereoWav(L, R, p);
    return p;
  };
  const whoosh = await mkSfx('whoosh', 0.30, (t, p) => { const s = (rand() * 0.36 + Math.sin(2 * Math.PI * (280 - p * 140) * t) * 0.22) * Math.sin(p * Math.PI) * 0.44; return [s, s * 0.92]; });
  const boom = await mkSfx('boom', 0.65, (t, p) => { const s = (Math.sin(2 * Math.PI * (130 - p * 85) * t) * 0.62 + rand() * 0.26 * Math.exp(-t * 8)) * Math.exp(-t * 4.5); return [s, s]; });
  const pop = await mkSfx('pop', 0.12, (t) => { const s = Math.sin(2 * Math.PI * (520 - t * 2200) * t) * Math.exp(-t * 42) * 0.42; return [s, s]; });
  const click = await mkSfx('click', 0.14, (t) => { const s = (Math.sin(2 * Math.PI * 1650 * t) * 0.52 + rand() * 0.40) * Math.exp(-t * 68); return [s, s]; });
  const ding = await mkSfx('ding', 0.72, (t, p) => { const s = (Math.sin(2 * Math.PI * 1318 * t) * 0.34 + Math.sin(2 * Math.PI * 1975 * t) * 0.18) * Math.min(1, p * 40) * Math.exp(-p * 4.2); return [s, s]; });

  const subClickTime = SUB_START_SEC + SUB_DUR_SEC * 0.48;
  const sfxCues = [
    [whoosh, 5.10, 0.52],
    [whoosh, 9.75, 0.48],
    [whoosh, 18.70, 0.50],
    [boom, 25.85, 0.64],
    [boom, 33.20, 0.62],
    [whoosh, 37.00, 0.52],
    [pop, SUB_START_SEC + 0.06, 0.40],
    [click, subClickTime, 0.85],
    [ding, subClickTime + 0.08, 0.65],
  ];
  const sfxTrack = path.join(WORK_DIR, 'sfx_track.wav');
  {
    const args = ['-nostdin', '-y', '-f', 'lavfi', '-t', SRC_DUR.toFixed(3), '-i', `anullsrc=r=${SR}:cl=stereo`];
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

  // Master audio: original stereo side bed (center vocal removed ~15.6dB!) + Charon voice + SFX -> -14 LUFS + 100ms cover intro delay!
  const finalAudio = path.join(WORK_DIR, 'final_audio.wav');
  await runCmd('ffmpeg', [
    '-nostdin', '-y', '-i', SRC_VIDEO, '-i', voiceTrack, '-i', sfxTrack,
    '-filter_complex',
    '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,pan=stereo|c0=c0-c1|c1=c1-c0,highpass=f=90,lowpass=f=9500,volume=2.6,alimiter=limit=0.70[bg_side];' +
    `[bg_side]apad=whole_dur=${SRC_DUR.toFixed(3)},volume=0.52,aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[bg_pad];` +
    '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=2[vsc][vmix];' +
    '[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.88[sfx];' +
    '[bg_pad][sfx]amix=inputs=2:duration=longest:normalize=0,aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[bed];' +
    '[bed][vsc]sidechaincompress=threshold=0.025:ratio=2.8:attack=10:release=180[bed_duck];' +
    `[vmix][bed_duck]amix=inputs=2:duration=first:dropout_transition=1:normalize=0,adelay=100|100,apad=whole_dur=${TOTAL_DUR.toFixed(3)},loudnorm=I=-14:TP=-1.0:LRA=7[aout]`,
    '-map', '[aout]', '-t', TOTAL_DUR.toFixed(3), '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', finalAudio,
  ]);
  console.log(`[AUDIO] Mastered -14 LUFS audio (+100ms cover intro): ${TOTAL_DUR.toFixed(2)}s`);

  const logoB64 = `data:image/png;base64,${(await fs.readFile(USER_LOGO)).toString('base64')}`;
  const browser = await chromium.launch({
    executablePath: CHROME_EXEC, headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--renderer-process-limit=1', '--js-flags=--max-old-space-size=256'],
  });
  const circlePng = path.join(WORK_DIR, 'meer_circle.png');
  const wmPng = path.join(WORK_DIR, 'meer_wm.png');
  const subFramesDir = path.join(WORK_DIR, 'sub_frames');
  await fs.mkdir(subFramesDir, { recursive: true });
  try {
    const cp = await browser.newPage({ viewport: { width: 100, height: 100 }, deviceScaleFactor: 1 });
    await cp.setContent(`<!DOCTYPE html><html><body style="margin:0;background:transparent;width:100px;height:100px;display:flex;align-items:center;justify-content:center;"><div style="width:90px;height:90px;border-radius:50%;overflow:hidden;border:3px solid #EF4444;box-shadow:0 3px 12px rgba(0,0,0,0.85),0 0 0 1.5px rgba(255,255,255,0.25);background:#000;"><img src="${logoB64}" style="width:100%;height:100%;object-fit:cover;transform:scale(1.04);"/></div></body></html>`, { waitUntil: 'load' });
    await cp.screenshot({ path: circlePng, omitBackground: true });
    await cp.close();

    const wp = await browser.newPage({ viewport: { width: 260, height: 42 }, deviceScaleFactor: 1 });
    await wp.setContent(`<!DOCTYPE html><html><body style="margin:0;background:transparent;width:260px;height:42px;display:flex;align-items:center;justify-content:center;font-family:'Noto Sans','DejaVu Sans',Arial,sans-serif;"><div style="display:flex;align-items:center;gap:7px;padding:4px 14px;border-radius:999px;background:rgba(8,10,16,0.86);border:1.5px solid rgba(255,255,255,0.32);box-shadow:0 3px 10px rgba(0,0,0,0.8);"><span style="width:7px;height:7px;border-radius:50%;background:#EF4444;display:inline-block;"></span><span style="font-size:15px;font-weight:900;letter-spacing:1.3px;color:rgba(255,255,255,0.96);white-space:nowrap;">MR. MEER OFFICIAL</span></div></body></html>`, { waitUntil: 'load' });
    await wp.screenshot({ path: wmPng, omitBackground: true });
    await wp.close();

    const sp = await browser.newPage({ viewport: { width: SUB_W, height: SUB_H }, deviceScaleFactor: 1 });
    const subHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
      *{box-sizing:border-box;margin:0;padding:0;}
      html,body{width:${SUB_W}px;height:${SUB_H}px;overflow:hidden;background:transparent;font-family:'Noto Sans','DejaVu Sans',Arial,sans-serif;}
      #wrap{position:relative;width:${SUB_W}px;height:${SUB_H}px;display:flex;align-items:center;justify-content:center;}
      #btn{display:flex;align-items:center;gap:12px;padding:10px 22px 10px 10px;border-radius:999px;background:rgba(15,23,42,0.90);border:2px solid rgba(255,255,255,0.28);box-shadow:0 10px 26px rgba(0,0,0,0.72);transform-origin:50% 50%;}
      #avatar{width:46px;height:46px;border-radius:50%;overflow:hidden;border:2px solid #EF4444;flex-shrink:0;background:#000;}
      #avatar img{width:100%;height:100%;object-fit:cover;}
      #meta{display:flex;flex-direction:column;gap:1px;margin-right:4px;}
      #cname{font-size:13px;font-weight:900;letter-spacing:0.6px;color:#FFF;white-space:nowrap;}
      #csub{font-size:10px;font-weight:700;color:#CBD5E1;letter-spacing:0.4px;}
      #action{display:flex;align-items:center;gap:6px;padding:9px 18px;border-radius:999px;background:#EF4444;color:#FFF;font-size:16px;font-weight:900;letter-spacing:1px;white-space:nowrap;box-shadow:0 4px 14px rgba(239,68,68,0.55);}
      #bell{display:inline-block;font-size:18px;transform-origin:50% 15%;}
      #cur{position:absolute;width:38px;height:38px;z-index:20;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.85));}
      #ring{position:absolute;width:54px;height:54px;border-radius:50%;border:3px solid #FACC15;opacity:0;pointer-events:none;z-index:5;}
    </style></head><body><div id="wrap"><div id="ring"></div><div id="btn"><div id="avatar"><img src="${logoB64}"/></div><div id="meta"><div id="cname">Mr. Meer</div><div id="csub">OFFICIAL</div></div><div id="action"><span id="atxt">SUBSCRIBE</span><span id="bell">🔔</span></div></div><svg id="cur" viewBox="0 0 24 24"><path d="M5 3l14 9-6.5 1.8L16 20l-2.6 1.2L10 15l-5 4V3z" fill="#FFF" stroke="#090D16" stroke-width="1.6" stroke-linejoin="round"/></svg></div><script>
      const eb=x=>1+2.70158*Math.pow(x-1,3)+1.70158*Math.pow(x-1,2);
      window.__setSub=p=>{
        const btn=document.getElementById('btn'),act=document.getElementById('action'),atxt=document.getElementById('atxt'),bell=document.getElementById('bell'),cur=document.getElementById('cur'),ring=document.getElementById('ring');
        const enter=Math.min(1,p/0.14),exit=p>0.88?Math.max(0,(1-p)/0.12):1,click=p>=0.48,press=(p>=0.45&&p<0.51)?0.91:1.0;
        btn.style.opacity=String((enter*exit).toFixed(3));
        btn.style.transform='translateY('+((1-eb(enter))*34+(1-exit)*20).toFixed(1)+'px) scale('+((0.82+0.18*eb(enter))*press).toFixed(3)+')';
        if(click){act.style.background='#334155';act.style.boxShadow='0 0 0 2.5px #FACC15,0 6px 18px rgba(250,204,21,0.40)';atxt.textContent='SUBSCRIBED';bell.style.transform='rotate('+(Math.sin((p-0.48)*58)*Math.max(0,1-(p-0.48)*2.5)*32).toFixed(1)+'deg)';}
        else{act.style.background='#EF4444';act.style.boxShadow='0 4px 14px rgba(239,68,68,0.55)';atxt.textContent='SUBSCRIBE';bell.style.transform='rotate(0deg)';}
        const cp=Math.min(1,Math.max(0,(p-0.16)/0.29)),curOp=p<0.12?0:(p>0.78?Math.max(0,(0.88-p)/0.10):1);
        cur.style.opacity=String(curOp.toFixed(3));
        cur.style.left=(335-cp*62+(click?(p-0.48)*14:0)).toFixed(1)+'px';
        cur.style.top=(112-cp*46+(click?(p-0.48)*12:0)).toFixed(1)+'px';
        if(p>=0.48&&p<0.74){const rp=(p-0.48)/0.26;ring.style.opacity=String(((1-rp)*0.9).toFixed(3));ring.style.left=(248-rp*10)+'px';ring.style.top=(37-rp*10)+'px';ring.style.transform='scale('+(0.5+rp*2.2).toFixed(3)+')';}else{ring.style.opacity='0';}
      };
    </script></body></html>`;
    await sp.setContent(subHtml, { waitUntil: 'load' });
    for (let f = 0; f < SUB_FRAMES; f++) {
      await sp.evaluate((p) => window.__setSub(p), f / Math.max(1, SUB_FRAMES - 1));
      await sp.screenshot({ path: path.join(subFramesDir, `f_${String(f).padStart(4, '0')}.png`), omitBackground: true });
    }
    await sp.close();
    console.log(`[SUB_PNG] Rendered ${SUB_FRAMES} transparent PNG Subscribe button frames!`);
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
  for (const b of meta) {
    if (b.tag) {
      drawFilters.push(`drawtext=fontfile='${fontPath}':text='${esc(b.tag)}':fontcolor=${b.tagText}:fontsize=36:box=1:boxcolor=${b.tagColor}@0.96:boxborderw=12:x=(w-text_w)/2:y=118:enable='between(t,${b.startSec.toFixed(2)},${b.slotEndSec.toFixed(2)})'`);
    }
    for (const ch of buildChunks(b.cap, b.startSec, b.endSec)) {
      drawFilters.push(`drawtext=fontfile='${fontPath}':text='${esc(ch.text)}':fontcolor=white:fontsize=34:borderw=4:bordercolor=black:shadowcolor=black@0.88:shadowx=2:shadowy=3:x=(w-text_w)/2:y=1162:enable='between(t,${ch.start.toFixed(2)},${ch.end.toFixed(2)})'`);
    }
  }

  // Upscale 360x640 -> 720x1280 crisply, cover old yellow header bar (y=110..186) cleanly with sleek dark cinema bar,
  // add top-left Mr. Meer Official circle logo (x=18, y=102), bottom MR. MEER OFFICIAL watermark pill (y=1104),
  // dynamic top hook badges & bottom synced captions, AND transparent PNG Subscribe button near the end (40.70..43.90s)!
  const mainGraded = path.join(WORK_DIR, 'main_graded.mp4');
  const fcMain = [
    '[0:v]scale=720:1280:flags=lanczos,eq=contrast=1.13:brightness=-0.01:saturation=1.22,colorchannelmixer=rr=1.04:gg=1.00:bb=1.04:rb=0.02:br=-0.02,unsharp=3:3:0.55,' +
      'drawbox=x=0:y=0:w=720:h=186:color=#070a10@1:t=fill,' +
      'drawbox=x=0:y=1112:w=720:h=168:color=#070a10@1:t=fill[v0]',
    '[v0][1:v]overlay=18:72:format=auto[v1]',
    '[v1][2:v]overlay=230:1096:format=auto[v2]',
    `[3:v]setpts=PTS-STARTPTS+${SUB_START_SEC.toFixed(2)}/TB[subv]`,
    `[v2][subv]overlay=(W-w)/2:954:format=auto:eof_action=pass:enable='between(t,${SUB_START_SEC.toFixed(2)},${(SUB_START_SEC + SUB_DUR_SEC).toFixed(2)})'[v3]`,
    `[v3]${drawFilters.join(',')},setsar=1,format=yuv420p[vout]`,
  ].join(';');

  await runCmd('ffmpeg', [
    '-nostdin', '-y', '-threads', '2',
    '-i', SRC_VIDEO,
    '-i', circlePng,
    '-i', wmPng,
    '-framerate', String(FPS), '-i', path.join(subFramesDir, 'f_%04d.png'),
    '-filter_complex', fcMain,
    '-map', '[vout]',
    '-t', SRC_DUR.toFixed(3), '-r', String(FPS), '-an',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '20',
    '-video_track_timescale', '30000', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
    mainGraded,
  ]);
  console.log('[MAIN] Upgraded 720x1280 + circle logo + MR. MEER OFFICIAL watermark + PNG Subscribe overlay ready!');

  const concatTxt = path.join(WORK_DIR, 'concat.txt');
  await fs.writeFile(concatTxt, `file '${introMp4}'\nfile '${mainGraded}'\n`);
  const silentFull = path.join(WORK_DIR, 'silent_full.mp4');
  await runCmd('ffmpeg', ['-nostdin', '-y', '-f', 'concat', '-safe', '0', '-i', concatTxt, '-c', 'copy', silentFull]);

  await runCmd('ffmpeg', [
    '-nostdin', '-y', '-threads', '2',
    '-i', silentFull, '-i', finalAudio, '-i', COVER_THUMB_HD,
    '-map', '0:v:0', '-map', '1:a:0', '-map', '2:v:0',
    '-c:v:0', 'copy',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-ac', '2',
    '-c:v:1', 'mjpeg', '-disposition:v:1', 'attached_pic',
    '-movflags', '+faststart', '-t', TOTAL_DUR.toFixed(3),
    FINAL_MP4,
  ]);
  console.log(`[FINAL] READY: ${FINAL_MP4} (${TOTAL_DUR.toFixed(2)}s)`);
}

main().catch((e) => { console.error('[FATAL]', e); process.exit(1); });
