import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const API_KEY = process.env.GEMINI_API_KEY || '';
if (!API_KEY) throw new Error('GEMINI_API_KEY missing');

const WS_URL = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${API_KEY}`;
const SRC_VIDEO = path.resolve('public/assets/aistudio/insane-power-story-challenge-facts-720-ytshorts.savetube.me_d7cd301d.mp4');
const WORK_DIR = path.resolve('.work/statue_short');
const OUT_DIR = path.resolve('outputs');
const SR = 44100;

// Exact shot-locked beats matching ffprobe scene cuts: 0.00 | 5.07 | 6.70 | 12.27 | 14.57 | 17.13 | 18.16 -> +4.50s outro
const BEATS = [
  {
    id: 'b1',
    startSec: 0.05,
    slotEndSec: 4.98,
    hi: 'कुछ लोग कह रहे हैं कि ये लड़की पुलिस ऑफिसर है, जो स्टैचू बनने की ट्रेनिंग लेती है ताकि चोरों को पकड़ा जा सके।',
    cap: 'Kuch log keh rahe hain yeh ladki police officer hai, jo statue banne ki training leti hai taake chor pakde ja sakein.',
    tag: 'STATUE TRAINING?!',
    tagColor: '#F59E0B',
    tagText: '#090B0E',
  },
  {
    id: 'b2',
    startSec: 5.08,
    slotEndSec: 6.62,
    hi: 'मगर ऐसा कुछ भी नहीं है!',
    cap: 'Magar aisa kuch bhi nahi hai!',
    tag: 'FAKE RUMOR!',
    tagColor: '#E11D48',
    tagText: '#FFFFFF',
  },
  {
    id: 'b3',
    startSec: 6.75,
    slotEndSec: 12.16,
    hi: 'दरअसल ये लोग लाइव परफॉर्मर हैं, जिन्हें स्टैचू की तरह गिरना होता है — बिल्कुल रबड़ के पुतले जैसा!',
    cap: 'Darasal yeh live performer hain, jinhe statue ki tarah girna hota hai — bilkul rubber ke putle jaisa!',
    tag: 'LIVE PERFORMER',
    tagColor: '#06B6D4',
    tagText: '#07111A',
  },
  {
    id: 'b4',
    startSec: 12.30,
    slotEndSec: 14.48,
    hi: 'गिरते ही बॉडी पूरी अकड़ जाती है!',
    cap: 'Girte hi body poori akad jaati hai!',
    tag: 'MANNEQUIN DROP!',
    tagColor: '#F97316',
    tagText: '#FFFFFF',
  },
  {
    id: 'b5',
    startSec: 14.62,
    slotEndSec: 18.02,
    hi: 'इसी लिए ये गिर कर स्टैचू की ट्रेनिंग लेते हैं!',
    cap: 'Isi liye yeh gir kar statue ki training lete hain!',
    tag: 'PRO STUNT!',
    tagColor: '#10B981',
    tagText: '#051510',
  },
  {
    id: 'b6',
    startSec: 18.25,
    slotEndSec: 22.45,
    hi: 'ऐसे ही शॉकिंग वीडियो के लिए अभी सब्सक्राइब और लाइक ज़रूर कर देना!',
    cap: 'Aise hi shocking video ke liye abhi Subscribe aur Like zaroor kar dena!',
    tag: '',
    tagColor: '#E11D48',
    tagText: '#FFFFFF',
  },
];

function runCmd(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += String(d)));
    p.stderr.on('data', (d) => (err += String(d)));
    p.on('error', reject);
    p.on('close', (c) => (c === 0 ? resolve({ out, err }) : reject(new Error(`${cmd} ${c}: ${err.slice(-300)}`))));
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

async function recordLiveBeats() {
  return new Promise((resolve, reject) => {
    const out = [];
    let idx = -1;
    let chunks = [];
    const ws = new WebSocket(WS_URL);
    const kill = setTimeout(() => { try { ws.close(); } catch {} reject(new Error('WS timeout')); }, 120000);

    const next = () => {
      idx++;
      if (idx >= BEATS.length) {
        clearTimeout(kill);
        try { ws.close(); } catch {}
        resolve(out);
        return;
      }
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
  });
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

async function buildAudioOnly() {
  await fs.mkdir(WORK_DIR, { recursive: true });
  await fs.mkdir(OUT_DIR, { recursive: true });
  const t0 = Date.now();
  const pcms = await recordLiveBeats();
  console.log(`[VOICE] All ${pcms.length} beats recorded in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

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
    const startSec = Math.max(b.startSec, prevEnd + 0.06);
    const slotDur = Math.max(1.0, b.slotEndSec - startSec);
    // Fit strictly INSIDE visual shot slot!
    const tempo = Math.max(0.95, Math.min(1.52, trimDur / slotDur));
    await runCmd('ffmpeg', ['-nostdin', '-y', '-i', trimW, '-af', `atempo=${tempo.toFixed(3)}`, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', normW]);
    const outDur = await getDur(normW);
    const endSec = startSec + outDur;
    prevEnd = endSec;
    console.log(`[SYNC] ${b.id}: trim=${trimDur.toFixed(2)}s -> slot=${slotDur.toFixed(2)}s -> tempo=${tempo.toFixed(2)}x -> [${startSec.toFixed(2)}s - ${endSec.toFixed(2)}s] (target <= ${b.slotEndSec.toFixed(2)}s)`);
    meta.push({ ...b, startSec, endSec, dur: outDur, wavPath: normW });
  }

  const totalDurSec = Math.max(22.66, prevEnd + 0.45);
  await fs.writeFile(path.join(WORK_DIR, 'meta.json'), JSON.stringify({ totalDurSec, beats: meta }, null, 2));

  // Build crisp voice track
  const voiceTrack = path.join(WORK_DIR, 'voice_track.wav');
  {
    const args = ['-nostdin', '-y', '-f', 'lavfi', '-t', totalDurSec.toFixed(3), '-i', `anullsrc=r=${SR}:cl=stereo`];
    const parts = [];
    const labels = ['[0:a]'];
    meta.forEach((m, i) => {
      args.push('-i', m.wavPath);
      const ms = Math.round(m.startSec * 1000);
      parts.push(`[${i + 1}:a]adelay=${ms}|${ms}[v${i}]`);
      labels.push(`[v${i}]`);
    });
    args.push('-filter_complex', `${parts.join(';')};${labels.join('')}amix=inputs=${labels.length}:duration=first:normalize=0,alimiter=limit=0.96[out]`, '-map', '[out]', '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', voiceTrack);
    await runCmd('ffmpeg', args);
  }

  // Synthesize crisp Foley SFX (whoosh on cuts, soft chime, pop, button_click, bell ding!)
  let seed = 31991;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 0xffffffff) * 2 - 1; };
  const mkSfx = async (name, durSec, fn) => {
    const n = Math.floor(SR * durSec);
    const L = new Float32Array(n), R = new Float32Array(n);
    for (let i = 0; i < n; i++) { const [a, b] = fn(i / SR, i / Math.max(1, n - 1)); L[i] = a; R[i] = b; }
    const p = path.join(WORK_DIR, `s_${name}.wav`);
    await writeStereoWav(L, R, p);
    return p;
  };
  const whoosh = await mkSfx('whoosh', 0.32, (t, p) => { const s = (rand() * 0.4 + Math.sin(2 * Math.PI * (260 - p * 120) * t) * 0.25) * Math.sin(p * Math.PI) * 0.48; return [s, s * 0.92]; });
  const thud = await mkSfx('thud', 0.28, (t) => { const s = Math.sin(2 * Math.PI * (120 - t * 180) * t) * Math.exp(-t * 20) * 0.62; return [s, s]; });
  const chime = await mkSfx('chime', 0.72, (t, p) => { const s = (Math.sin(2 * Math.PI * 660 * t) * 0.3 + Math.sin(2 * Math.PI * 990 * t) * 0.16) * Math.min(1, p * 35) * Math.exp(-p * 4.5); return [s, s]; });
  const click = await mkSfx('click', 0.14, (t) => { const s = (Math.sin(2 * Math.PI * 1650 * t) * 0.52 + rand() * 0.42) * Math.exp(-t * 68); return [s, s]; });
  const ding = await mkSfx('ding', 0.9, (t, p) => { const s = (Math.sin(2 * Math.PI * 1318 * t) * 0.4 + Math.sin(2 * Math.PI * 1975 * t) * 0.22) * Math.min(1, p * 40) * Math.exp(-p * 3.8); return [s, s]; });

  const outroStart = 18.16;
  const outroDur = totalDurSec - outroStart;
  const sfxCues = [
    [whoosh, 5.05, 0.58],
    [thud, 6.20, 0.52],
    [whoosh, 6.70, 0.52],
    [whoosh, 12.26, 0.58],
    [thud, 12.80, 0.62],
    [whoosh, 14.56, 0.52],
    [whoosh, 17.13, 0.52],
    [chime, outroStart + 0.08, 0.68],
    [click, outroStart + outroDur * 0.52, 0.95],
    [ding, outroStart + outroDur * 0.55, 0.85],
  ];

  const sfxTrack = path.join(WORK_DIR, 'sfx_track.wav');
  {
    const args = ['-nostdin', '-y', '-f', 'lavfi', '-t', totalDurSec.toFixed(3), '-i', `anullsrc=r=${SR}:cl=stereo`];
    const parts = [];
    const labels = ['[0:a]'];
    sfxCues.forEach(([p, st, g], i) => {
      args.push('-i', p);
      const ms = Math.max(0, Math.round(st * 1000));
      parts.push(`[${i + 1}:a]adelay=${ms}|${ms},volume=${g}[s${i}]`);
      labels.push(`[s${i}]`);
    });
    args.push('-filter_complex', `${parts.join(';')};${labels.join('')}amix=inputs=${labels.length}:duration=first:normalize=0,alimiter=limit=0.96[out]`, '-map', '[out]', '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', sfxTrack);
    await runCmd('ffmpeg', args);
  }

  // Mix original stereo music bed (center narrator removed!) + our crisp synced Charon voice + Foley SFX -> -14 LUFS!
  const finalAudio = path.join(WORK_DIR, 'final_audio.wav');
  await runCmd('ffmpeg', [
    '-nostdin', '-y',
    '-i', SRC_VIDEO, '-i', voiceTrack, '-i', sfxTrack,
    '-filter_complex',
    '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,pan=stereo|c0=c0-c1|c1=c1-c0,highpass=f=95,lowpass=f=9000,volume=2.6,alimiter=limit=0.68[bg_side];' +
    `[bg_side]apad=whole_dur=${totalDurSec.toFixed(3)},afade=t=out:st=17.9:d=0.6,volume=0.52,aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[bg_pad];` +
    '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=2[vsc][vmix];' +
    '[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.88[sfx];' +
    '[bg_pad][sfx]amix=inputs=2:duration=longest:normalize=0,aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[bed];' +
    '[bed][vsc]sidechaincompress=threshold=0.025:ratio=2.8:attack=10:release=180[bed_duck];' +
    '[vmix][bed_duck]amix=inputs=2:duration=first:dropout_transition=1:normalize=0,loudnorm=I=-14:TP=-1.0:LRA=7[aout]',
    '-map', '[aout]', '-t', totalDurSec.toFixed(3), '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', finalAudio,
  ]);
  console.log(`[AUDIO] FINAL AUDIO READY: ${totalDurSec.toFixed(2)}s (${finalAudio})`);
}

buildAudioOnly().catch((e) => { console.error('[FATAL]', e); process.exit(1); });
