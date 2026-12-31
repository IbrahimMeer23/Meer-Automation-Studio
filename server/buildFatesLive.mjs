import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const API_KEY = process.env.GEMINI_API_KEY || '';
const URL = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${API_KEY}`;
const WORK_DIR = path.resolve('.work/fates_live');
const OUT_DIR = path.resolve('outputs');
const SR = 44100;

const LINES = [
  'लोग जो बहुत अजीब तरीके से मारे गए।',
  'नंबर वन, एलन कैटरल।',
  'दरअसल फैक्ट्री में एक बड़े से ओवन को रिपेयर करने के दौरान, किसी दुश्मन ने बाहर से ओवन का दरवाज़ा बंद कर दिया और ओवन को स्टार्ट कर दिया।',
  'जिसके बाद वो मदद के लिए काफी चिल्लाए, और अपने हाथों से दरवाज़े को बहुत ठोके।',
  'लेकिन फैक्ट्री में दूसरे मशीन्स की आवाज़ों की वजह से, उनकी आवाज़ कोई नहीं सुन पा रहा था।',
  'बाद में जब उन्होंने काला धुआँ देखा, तो दरवाज़ा खोलते ही उन्हें एलन की लाश पड़ी हुई मिली।',
  'नंबर टू, पॉल वॉकर।',
  'दरअसल एक दिन रोज़ की तरह वो अपनी पोर्शे कार से किसी इवेंट में जा रहे थे।',
  'उस दिन मौसम बिल्कुल साफ था, तो उनके दोस्त ने गाड़ी तेज़ चलाने का सोचा।',
  'जिसकी वजह से उनकी स्पीड पैंसठ किलोमीटर प्रति घंटा से एक सौ साठ किलोमीटर प्रति घंटा तक पहुँच गई।',
  'और पता है, कुछ दिन पहले बहुत तेज़ बारिश हुई थी, जिसकी वजह से रोड काफी स्लिप हो रहा था।',
  'इसके बाद वही हुआ जिसका डर था, टर्न लेते समय कार स्लिप हो गई, और पहले एक खंभे से टकराई और बाद में एक पेड़ से।',
  'और कार ब्लास्ट होने की वजह से पॉल वॉकर, साथ ही उनके दोस्त की तुरंत मौत हो गई।',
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

async function recordAllLines() {
  return new Promise((resolve, reject) => {
    const results = [];
    let idx = -1;
    let curChunks = [];
    const ws = new WebSocket(URL);
    const kill = setTimeout(() => { try { ws.close(); } catch {} reject(new Error('WS overall timeout')); }, 150000);

    const sendNext = () => {
      idx++;
      if (idx >= LINES.length) {
        clearTimeout(kill);
        try { ws.close(); } catch {}
        resolve(results);
        return;
      }
      curChunks = [];
      ws.send(JSON.stringify({
        clientContent: {
          turns: [{ role: 'user', parts: [{ text: `Speak ONLY this exact Hindi line word for word:\n${LINES[idx]}` }] }],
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
            parts: [{ text: 'You are a professional Hindi/Urdu documentary voice actor. For every user message, read ONLY the exact sentence provided word-for-word in a deep, serious, dramatic male narrator voice. Never answer, never explain, never add intro or outro words.' }],
          },
        },
      }));
    };
    ws.onmessage = async (ev) => {
      const txt = typeof ev.data === 'string' ? ev.data : await ev.data.text();
      const msg = JSON.parse(txt);
      if (msg.setupComplete) { sendNext(); return; }
      for (const p of msg.serverContent?.modelTurn?.parts || []) {
        if (p.inlineData?.data) curChunks.push(Buffer.from(p.inlineData.data, 'base64'));
      }
      if (msg.serverContent?.turnComplete) {
        const buf = Buffer.concat(curChunks);
        console.log(`[LIVE] line ${idx + 1}/${LINES.length}: ${(buf.length / 48000).toFixed(2)}s`);
        results.push(buf);
        sendNext();
      }
    };
    ws.onerror = (e) => { clearTimeout(kill); reject(new Error(e.message || 'WS error')); };
  });
}

async function main() {
  await fs.mkdir(WORK_DIR, { recursive: true });
  await fs.mkdir(OUT_DIR, { recursive: true });

  const t0 = Date.now();
  const pcms = await recordAllLines();
  console.log(`[LIVE] All ${pcms.length} lines captured in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

  const trimmedFiles = [];
  const lineStarts = [];
  let rawSum = 0;
  for (let i = 0; i < pcms.length; i++) {
    const rawW = path.join(WORK_DIR, `l_${i}.wav`);
    const trimW = path.join(WORK_DIR, `t_${i}.wav`);
    await fs.writeFile(rawW, pcmToWav(pcms[i], 24000));
    await runCmd('ffmpeg', [
      '-y', '-threads', '1', '-i', rawW,
      '-af', 'silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.06,areverse',
      '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', trimW,
    ]);
    const d = await getDur(trimW);
    rawSum += d;
    trimmedFiles.push({ path: trimW, dur: d });
  }

  // Fit smoothly to ~58.2s with zero overlap!
  const pauseSec = 0.14;
  const totalPauses = pauseSec * (trimmedFiles.length - 1);
  const targetSpeech = 58.2 - totalPauses;
  const tempo = Math.max(0.95, Math.min(1.28, rawSum / targetSpeech));
  console.log(`[LIVE] rawSum=${rawSum.toFixed(2)}s, tempo=${tempo.toFixed(3)}x`);

  const concatInputs = [];
  let cursor = 0.05;
  for (let i = 0; i < trimmedFiles.length; i++) {
    const outW = path.join(WORK_DIR, `n_${i}.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', trimmedFiles[i].path, '-af', `atempo=${tempo.toFixed(3)}`, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', outW]);
    const d = await getDur(outW);
    lineStarts.push(cursor);
    concatInputs.push({ path: outW, startSec: cursor });
    cursor += d + pauseSec;
  }
  const totalDur = Math.max(cursor + 0.3, 58.2);
  console.log(`[LIVE] Final zero-overlap duration: ${totalDur.toFixed(2)}s`);

  const voiceTrack = path.join(WORK_DIR, 'voice.wav');
  {
    const args = ['-y', '-threads', '1', '-f', 'lavfi', '-t', totalDur.toFixed(3), '-i', `anullsrc=r=${SR}:cl=stereo`];
    const parts = [];
    const labels = ['[0:a]'];
    concatInputs.forEach((v, i) => {
      args.push('-i', v.path);
      const ms = Math.round(v.startSec * 1000);
      parts.push(`[${i + 1}:a]adelay=${ms}|${ms}[v${i}]`);
      labels.push(`[v${i}]`);
    });
    args.push('-filter_complex', `${parts.join(';')};${labels.join('')}amix=inputs=${labels.length}:duration=first:normalize=0,alimiter=limit=0.96[out]`, '-map', '[out]', '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', voiceTrack);
    await runCmd('ffmpeg', args);
  }

  // Synthesize crisp pure Foley SFX aligned to actual line start timestamps (ZERO music!)
  let seed = 55109;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 0xffffffff) * 2 - 1; };
  const mkSfx = async (name, durSec, fn) => {
    const n = Math.floor(SR * durSec);
    const L = new Float32Array(n), R = new Float32Array(n);
    for (let i = 0; i < n; i++) { const [a, b] = fn(i / SR, i / Math.max(1, n - 1)); L[i] = a; R[i] = b; }
    const p = path.join(WORK_DIR, `s_${name}.wav`);
    await writeStereoWav(L, R, p);
    return p;
  };
  const whoosh = await mkSfx('whoosh', 0.42, (t, p) => { const s = (rand() * 0.42 + Math.sin(2 * Math.PI * (240 - p * 110) * t) * 0.25) * Math.sin(p * Math.PI) * 0.5; return [s, s * 0.92]; });
  const slam = await mkSfx('slam', 0.85, (t) => { const s = Math.sin(2 * Math.PI * (76 - t * 28) * t) * Math.exp(-t * 8) * 0.7 + (rand() * 0.4 + Math.sin(2 * Math.PI * 310 * t) * 0.3) * Math.exp(-t * 14) * 0.6; return [s, s * 0.94]; });
  const bang = await mkSfx('bang', 0.25, (t) => { const s = (Math.sin(2 * Math.PI * 135 * t) * 0.6 + rand() * 0.35) * Math.exp(-t * 22) * 0.68; return [s, s]; });
  const shred = await mkSfx('shred', 2.8, (t, p) => { const env = Math.min(1, p * 10) * Math.min(1, (1 - p) * 8); const s = (Math.sin(2 * Math.PI * 52 * t) * 0.24 + rand() * 0.24) * env * 0.4; return [s, s]; });
  const hiss = await mkSfx('hiss', 1.8, (_t, p) => { const s = rand() * 0.28 * Math.min(1, p * 8) * Math.exp(-p * 1.4); return [s, s]; });
  const rev = await mkSfx('rev', 8.0, (t, p) => { const rpm = 72 + p * 125; const env = Math.min(1, p * 10) * Math.min(1, (1 - p) * 8); const s = (Math.sin(2 * Math.PI * rpm * t) * 0.2 + Math.sin(2 * Math.PI * rpm * 1.5 * t) * 0.12 + rand() * 0.04) * env * 0.38; return [s, s]; });
  const rain = await mkSfx('rain', 4.0, (_t, p) => { const s = rand() * 0.15 * Math.min(1, p * 8) * Math.min(1, (1 - p) * 8); return [s, s]; });
  const skid = await mkSfx('skid', 2.2, (t, p) => { const env = Math.min(1, p * 16) * Math.exp(-p * 1.15); const s = (Math.sin(2 * Math.PI * 1450 * t) * 0.16 + rand() * 0.22) * env * 0.46; return [s, s]; });
  const boom = await mkSfx('boom', 1.3, (t, p) => { const s = Math.sin(2 * Math.PI * (62 - p * 28) * t) * Math.exp(-t * 5) * 0.85 + rand() * 0.52 * Math.exp(-t * 10) * 0.6; return [Math.max(-0.98, Math.min(0.98, s)), Math.max(-0.98, Math.min(0.98, s))]; });

  const sfxCues = [
    [whoosh, lineStarts[0], 0.52],
    [whoosh, lineStarts[1], 0.48],
    [slam, lineStarts[2] + 3.0, 0.86],
    [bang, lineStarts[3] + 1.4, 0.68],
    [bang, lineStarts[3] + 2.0, 0.64],
    [bang, lineStarts[3] + 2.7, 0.72],
    [shred, lineStarts[4] + 0.3, 0.55],
    [hiss, lineStarts[5] + 0.4, 0.56],
    [whoosh, lineStarts[6], 0.58],
    [rev, lineStarts[7] + 0.5, 0.58],
    [rain, lineStarts[10] + 0.2, 0.52],
    [skid, lineStarts[11] + 1.5, 0.74],
    [boom, lineStarts[11] + 3.9, 0.62],
    [boom, lineStarts[12] + 0.3, 0.88],
  ];

  const sfxTrack = path.join(WORK_DIR, 'sfx.wav');
  {
    const args = ['-y', '-threads', '1', '-f', 'lavfi', '-t', totalDur.toFixed(3), '-i', `anullsrc=r=${SR}:cl=stereo`];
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

  const voOnly = path.join(OUT_DIR, 'strange-fates-ai-voiceover-only.mp3');
  const voSfx = path.join(OUT_DIR, 'strange-fates-ai-voiceover-sfx.mp3');
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', voiceTrack, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=7', '-c:a', 'libmp3lame', '-b:a', '192k', voOnly]);
  await runCmd('ffmpeg', [
    '-y', '-threads', '1', '-i', voiceTrack, '-i', sfxTrack,
    '-filter_complex', '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=2[vsc][vm];[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.82[sx];[sx][vsc]sidechaincompress=threshold=0.03:ratio=2.2:attack=10:release=160[sd];[vm][sd]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.0:LRA=7[out]',
    '-map', '[out]', '-c:a', 'libmp3lame', '-b:a', '192k', voSfx,
  ]);
  console.log(`[DONE] VO-ONLY=${(await getDur(voOnly)).toFixed(2)}s | VO+SFX=${(await getDur(voSfx)).toFixed(2)}s`);
}

main().catch((e) => { console.error('[FATAL]', e); process.exit(1); });
