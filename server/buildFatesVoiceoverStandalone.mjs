import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const API_KEY = process.env.GEMINI_API_KEY || '';
if (!API_KEY) throw new Error('GEMINI_API_KEY is missing!');

const SR = 44100;
const TOTAL_DUR_SEC = 58.6;
const WORK_DIR = path.resolve(process.cwd(), '.work', 'strange_fates_standalone');
const OUT_DIR = path.resolve(process.cwd(), 'outputs');

const BEATS = [
  { id: 'b01', startSec: 0.05, endSec: 2.85, text: 'लोग जो बहुत अजीब तरीके से मारे गए।' },
  { id: 'b02', startSec: 2.90, endSec: 4.35, text: 'नंबर वन, एलन कैटरल।' },
  {
    id: 'b03',
    startSec: 4.40,
    endSec: 10.30,
    text: 'दरअसल फैक्ट्री में एक बड़े से ओवन को रिपेयर करने के दौरान, किसी दुश्मन ने बाहर से ओवन का दरवाज़ा बंद कर दिया और ओवन को स्टार्ट कर दिया।',
  },
  {
    id: 'b04',
    startSec: 10.35,
    endSec: 16.50,
    text: 'जिसके बाद वो मदद के लिए काफी चिल्लाए, और अपने हाथों से दरवाज़े को बहुत ठोके।',
  },
  {
    id: 'b05',
    startSec: 16.55,
    endSec: 21.40,
    text: 'लेकिन फैक्ट्री में दूसरे मशीन्स की आवाज़ों की वजह से, उनकी आवाज़ कोई नहीं सुन पा रहा था।',
  },
  {
    id: 'b06',
    startSec: 21.50,
    endSec: 26.80,
    text: 'बाद में जब उन्होंने काला धुआँ देखा, तो दरवाज़ा खोलते ही उन्हें एलन की लाश पड़ी हुई मिली।',
  },
  { id: 'b07', startSec: 26.90, endSec: 28.45, text: 'नंबर टू, पॉल वॉकर।' },
  {
    id: 'b08',
    startSec: 28.50,
    endSec: 32.35,
    text: 'दरअसल एक दिन रोज़ की तरह वो अपनी पोर्शे कार से किसी इवेंट में जा रहे थे।',
  },
  {
    id: 'b09',
    startSec: 32.40,
    endSec: 36.25,
    text: 'उस दिन मौसम बिल्कुल साफ था, तो उनके दोस्त ने गाड़ी तेज़ चलाने का सोचा।',
  },
  {
    id: 'b10',
    startSec: 36.30,
    endSec: 40.95,
    text: 'जिसकी वजह से उनकी स्पीड 65 किलोमीटर प्रति घंटा से 160 किलोमीटर प्रति घंटा तक पहुँच गई।',
  },
  {
    id: 'b11',
    startSec: 41.00,
    endSec: 45.75,
    text: 'और पता है, कुछ दिन पहले बहुत तेज़ बारिश हुई थी, जिसकी वजह से रोड काफी स्लिप हो रहा था।',
  },
  {
    id: 'b12',
    startSec: 45.80,
    endSec: 53.30,
    text: 'इसके बाद वही हुआ जिसका डर था — टर्न लेते समय कार स्लिप हो गई, और पहले एक खंभे से टकराई और बाद में एक पेड़ से।',
  },
  {
    id: 'b13',
    startSec: 53.35,
    endSec: 58.35,
    text: 'और कार ब्लास्ट होने की वजह से पॉल वॉकर, साथ ही उनके दोस्त की तुरंत मौत हो गई।',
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
    p.on('close', (code) => {
      if (code === 0) resolve({ out, err });
      else reject(new Error(`${cmd} exited ${code}: ${err.slice(-400)}`));
    });
  });
}

async function getDuration(filePath) {
  const { out } = await runCmd('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', filePath]);
  return parseFloat(out.trim()) || 0;
}

function pcmToWav(pcmBuf, sampleRate = 24000, channels = 1) {
  const byteRate = sampleRate * channels * 2;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuf.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(channels * 2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuf.length, 40);
  return Buffer.concat([header, pcmBuf]);
}

async function callInteractionsTts(model, text) {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': API_KEY,
      'User-Agent': 'aistudio-build',
    },
    body: JSON.stringify({
      model,
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Deep, calm, suspenseful documentary narrator, steady pace, clear Hindi pronunciation',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [{ language: 'hi-IN', voice: 'Charon' }],
      },
      store: false,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${model} HTTP ${res.status}: ${body.slice(0, 180)}`);
  }
  const data = await res.json();
  const b64 = data?.output_audio?.data;
  if (!b64) throw new Error(`${model} missing output_audio.data`);
  const buf = Buffer.from(b64, 'base64');
  if (buf.slice(0, 4).toString('ascii') === 'RIFF') return buf;
  return pcmToWav(buf, 24000, 1);
}

async function callLegacyTts(model, text) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': API_KEY,
      'User-Agent': 'aistudio-build',
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: `Read strictly verbatim in a deep, serious, suspenseful documentary male voice: ${text}`,
            },
          ],
        },
      ],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } },
        },
      },
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${model} HTTP ${res.status}: ${body.slice(0, 180)}`);
  }
  const data = await res.json();
  const part = data?.candidates?.[0]?.content?.parts?.find((p) => p?.inlineData?.data);
  if (!part) throw new Error(`${model} missing inlineData audio`);
  const buf = Buffer.from(part.inlineData.data, 'base64');
  if (buf.slice(0, 4).toString('ascii') === 'RIFF') return buf;
  return pcmToWav(buf, 24000, 1);
}

async function synthesizeCharon(text, idx) {
  const errors = [];
  // Try Interactions TTS models first, then Gemini 2.5 preview TTS
  for (const m of ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts']) {
    try {
      const buf = await callInteractionsTts(m, text);
      console.log(`[TTS] b${String(idx + 1).padStart(2, '0')} OK via ${m} (${buf.length} bytes)`);
      return buf;
    } catch (e) {
      errors.push(String(e.message || e));
    }
  }
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const buf = await callLegacyTts('gemini-2.5-flash-preview-tts', text);
      console.log(`[TTS] b${String(idx + 1).padStart(2, '0')} OK via gemini-2.5-flash-preview-tts (${buf.length} bytes)`);
      return buf;
    } catch (e) {
      errors.push(`attempt${attempt}: ${String(e.message || e)}`);
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  throw new Error(`All TTS failed on beat ${idx + 1}: ${errors.join(' | ')}`);
}

async function writeStereoWav(L, R, sampleRate, outPath) {
  const n = L.length;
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
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), off);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), off + 2);
    off += 4;
  }
  await fs.writeFile(outPath, buf);
}

async function buildFoleySfx() {
  let seed = 88421;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };
  const make = async (name, durSec, fn) => {
    const n = Math.floor(SR * durSec);
    const L = new Float32Array(n);
    const R = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const [lv, rv] = fn(i / SR, i / Math.max(1, n - 1));
      L[i] = lv;
      R[i] = rv;
    }
    const pth = path.join(WORK_DIR, `sfx_${name}.wav`);
    await writeStereoWav(L, R, SR, pth);
    return pth;
  };

  const whoosh = await make('whoosh', 0.45, (t, p) => {
    const env = Math.sin(p * Math.PI);
    const s = (rand() * 0.45 + Math.sin(2 * Math.PI * (240 - p * 120) * t) * 0.25) * env * 0.52;
    return [s * (1 - p * 0.2), s * (0.8 + p * 0.2)];
  });
  const ovenSlam = await make('oven_slam', 0.85, (t) => {
    const env = Math.exp(-t * 14);
    const boom = Math.sin(2 * Math.PI * (78 - t * 28) * t) * Math.exp(-t * 8) * 0.72;
    const clang = (rand() * 0.45 + Math.sin(2 * Math.PI * 310 * t) * 0.35 + Math.sin(2 * Math.PI * 690 * t) * 0.18) * env;
    const s = boom + clang * 0.65;
    return [s, s * 0.94];
  });
  const doorBang = await make('door_bang', 0.28, (t) => {
    const env = Math.exp(-t * 22);
    const s = (Math.sin(2 * Math.PI * 135 * t) * 0.65 + rand() * 0.35 + Math.sin(2 * Math.PI * 420 * t) * 0.2) * env * 0.70;
    return [s, s * 0.95];
  });
  const shredder = await make('shredder', 3.0, (t, p) => {
    const env = Math.min(1, p * 10) * Math.min(1, (1 - p) * 8);
    const low = Math.sin(2 * Math.PI * (52 + Math.sin(t * 7) * 8) * t) * 0.24;
    const teeth = Math.sign(Math.sin(2 * Math.PI * 145 * t)) * 0.11;
    const grit = rand() * 0.26;
    const s = (low + teeth + grit) * env * 0.42;
    return [s * 0.95, s * 1.05];
  });
  const smokeHiss = await make('smoke_hiss', 1.9, (_t, p) => {
    const env = Math.min(1, p * 8) * Math.exp(-p * 1.4);
    const s = rand() * 0.30 * env;
    return [s, s * 0.92];
  });
  const carRev = await make('car_rev', 11.2, (t, p) => {
    const env = Math.min(1, p * 10) * Math.min(1, (1 - p) * 8);
    const rpm = 72 + p * 128;
    const eng =
      Math.sin(2 * Math.PI * rpm * t) * 0.20 +
      Math.sin(2 * Math.PI * rpm * 1.5 * t) * 0.12 +
      Math.sin(2 * Math.PI * rpm * 2.0 * t) * 0.08 +
      rand() * 0.04;
    const s = eng * env * 0.40;
    return [s * 1.02, s * 0.98];
  });
  const rain = await make('rain', 4.6, (_t, p) => {
    const env = Math.min(1, p * 8) * Math.min(1, (1 - p) * 8);
    const s = rand() * 0.16 * env;
    return [s * 0.95, s * 1.05];
  });
  const tireSkid = await make('tire_skid', 2.4, (t, p) => {
    const env = Math.min(1, p * 16) * Math.exp(-p * 1.15);
    const s =
      (Math.sin(2 * Math.PI * (1420 + Math.sin(t * 8) * 60) * t) * 0.18 +
        Math.sin(2 * Math.PI * (2180 + Math.sin(t * 11) * 70) * t) * 0.12 +
        rand() * 0.24) *
      env *
      0.48;
    return [s * 0.92, s * 1.08];
  });
  const impact = await make('impact', 1.35, (t, p) => {
    const boom = Math.sin(2 * Math.PI * (64 - p * 30) * t) * Math.exp(-t * 5.2) * 0.85;
    const crunch = (rand() * 0.62 + Math.sin(2 * Math.PI * 520 * t) * 0.24) * Math.exp(-t * 10.5) * 0.65;
    const s = Math.max(-0.98, Math.min(0.98, boom + crunch));
    return [s, s * 0.95];
  });

  return [
    { path: whoosh, startSec: 0.05, gain: 0.55 },
    { path: whoosh, startSec: 2.85, gain: 0.50 },
    { path: ovenSlam, startSec: 8.15, gain: 0.90 },
    { path: doorBang, startSec: 12.2, gain: 0.72 },
    { path: doorBang, startSec: 12.85, gain: 0.68 },
    { path: doorBang, startSec: 13.5, gain: 0.74 },
    { path: doorBang, startSec: 14.3, gain: 0.65 },
    { path: doorBang, startSec: 15.05, gain: 0.70 },
    { path: shredder, startSec: 16.9, gain: 0.58 },
    { path: smokeHiss, startSec: 22.0, gain: 0.60 },
    { path: whoosh, startSec: 26.85, gain: 0.62 },
    { path: carRev, startSec: 29.2, gain: 0.60 },
    { path: rain, startSec: 40.9, gain: 0.52 },
    { path: tireSkid, startSec: 47.0, gain: 0.76 },
    { path: impact, startSec: 50.4, gain: 0.66 },
    { path: impact, startSec: 53.0, gain: 0.92 },
  ];
}

async function main() {
  await fs.mkdir(WORK_DIR, { recursive: true });
  await fs.mkdir(OUT_DIR, { recursive: true });

  // Synthesize each beat (reusing cached WAV if already exists)
  const placedVoice = [];
  for (let i = 0; i < BEATS.length; i++) {
    const b = BEATS[i];
    const rawWav = path.join(WORK_DIR, `${b.id}_raw.wav`);
    try {
      await fs.access(rawWav);
      console.log(`[TTS] ${b.id} cached`);
    } catch {
      const buf = await synthesizeCharon(b.text, i);
      await fs.writeFile(rawWav, buf);
      await new Promise((r) => setTimeout(r, 250));
    }

    const rawDur = await getDuration(rawWav);
    const slotDur = Math.max(1.2, b.endSec - b.startSec - 0.08);
    const tempo = Math.max(0.95, Math.min(1.42, rawDur / slotDur));
    const normWav = path.join(WORK_DIR, `${b.id}_norm.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawWav, '-af', `atempo=${tempo.toFixed(3)}`, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', normWav]);
    const finalDur = await getDuration(normWav);
    console.log(`[TIMING] ${b.id}: raw=${rawDur.toFixed(2)}s -> slot=${slotDur.toFixed(2)}s -> tempo=${tempo.toFixed(2)}x -> ${finalDur.toFixed(2)}s @ ${b.startSec.toFixed(2)}s`);
    placedVoice.push({ path: normWav, startSec: b.startSec, gain: 1.0 });
  }

  // Build exact-length stereo voice track using ffmpeg adelay + amix
  const voiceTrack = path.join(WORK_DIR, 'voice_track.wav');
  {
    const args = ['-y', '-threads', '1', '-f', 'lavfi', '-t', String(TOTAL_DUR_SEC), '-i', `anullsrc=r=${SR}:cl=stereo`];
    const parts = [];
    const mixLabels = ['[0:a]'];
    placedVoice.forEach((v, i) => {
      args.push('-i', v.path);
      const ms = Math.round(v.startSec * 1000);
      parts.push(`[${i + 1}:a]adelay=${ms}|${ms},volume=${v.gain}[v${i}]`);
      mixLabels.push(`[v${i}]`);
    });
    const fc = `${parts.join(';')};${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:normalize=0,alimiter=limit=0.96[outv]`;
    args.push('-filter_complex', fc, '-map', '[outv]', '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', voiceTrack);
    await runCmd('ffmpeg', args);
  }

  // Build pure Foley SFX track (ZERO background music!)
  const sfxItems = await buildFoleySfx();
  const sfxTrack = path.join(WORK_DIR, 'sfx_track.wav');
  {
    const args = ['-y', '-threads', '1', '-f', 'lavfi', '-t', String(TOTAL_DUR_SEC), '-i', `anullsrc=r=${SR}:cl=stereo`];
    const parts = [];
    const mixLabels = ['[0:a]'];
    sfxItems.forEach((s, i) => {
      args.push('-i', s.path);
      const ms = Math.round(s.startSec * 1000);
      parts.push(`[${i + 1}:a]adelay=${ms}|${ms},volume=${s.gain}[s${i}]`);
      mixLabels.push(`[s${i}]`);
    });
    const fc = `${parts.join(';')};${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:normalize=0,alimiter=limit=0.96[outs]`;
    args.push('-filter_complex', fc, '-map', '[outs]', '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', sfxTrack);
    await runCmd('ffmpeg', args);
  }

  const voiceOnlyMp3 = path.join(OUT_DIR, 'strange-fates-ai-voiceover-only.mp3');
  const finalWav = path.join(OUT_DIR, 'strange-fates-ai-voiceover-sfx.wav');
  const finalMp3 = path.join(OUT_DIR, 'strange-fates-ai-voiceover-sfx.mp3');

  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', voiceTrack, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=7', '-c:a', 'libmp3lame', '-b:a', '192k', voiceOnlyMp3]);

  const mixFilter =
    '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=2[vsc][vmix];' +
    '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.85[sfx];' +
    '[sfx][vsc]sidechaincompress=threshold=0.030:ratio=2.2:attack=10:release=160[sfx_duck];' +
    '[vmix][sfx_duck]amix=inputs=2:duration=first:dropout_transition=1:normalize=0,alimiter=limit=0.96[outa]';

  const rawMix = path.join(WORK_DIR, 'raw_mix.wav');
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', voiceTrack, '-i', sfxTrack, '-filter_complex', mixFilter, '-map', '[outa]', '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', rawMix]);
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawMix, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=7', '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', finalWav]);
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', finalWav, '-c:a', 'libmp3lame', '-b:a', '192k', finalMp3]);

  const d1 = await getDuration(finalMp3);
  const d2 = await getDuration(voiceOnlyMp3);
  console.log(`[DONE] SFX+VO=${d1.toFixed(2)}s (${finalMp3}) | VO-ONLY=${d2.toFixed(2)}s (${voiceOnlyMp3})`);
}

main().catch((e) => {
  console.error('[FATAL]', e);
  process.exit(1);
});
