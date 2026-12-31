import fs from 'node:fs/promises';
import path from 'node:path';
import { assembleStereoPcmTrack, synthesizeUniformBaritoneWav } from './fakeGuruRenderer.ts';
import { probeMedia, runCmd } from './media.ts';

const SR = 44100;
const WORK_DIR = path.resolve(process.cwd(), '.work', 'strange_fates_vo');
const OUT_DIR = path.resolve(process.cwd(), 'outputs');
const COVER_SRC = path.resolve(process.cwd(), 'src', 'assets', 'images', 'strange_fates_cover_1798034605528.jpg');
const COVER_OUT = path.join(OUT_DIR, 'strange-fates-cover-thumb.jpg');
const FINAL_WAV = path.join(OUT_DIR, 'strange-fates-ai-voiceover-sfx.wav');
const FINAL_MP3 = path.join(OUT_DIR, 'strange-fates-ai-voiceover-sfx.mp3');
const VOICE_ONLY_MP3 = path.join(OUT_DIR, 'strange-fates-ai-voiceover-only.mp3');
const TOTAL_DUR_SEC = 58.6;

interface TimedBeat {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

const BEATS: TimedBeat[] = [
  { id: 'b01', startSec: 0.05, endSec: 2.85, text: 'Log jo bahut ajeeb tareeke se maare gaye.' },
  { id: 'b02', startSec: 2.90, endSec: 4.35, text: 'Number one, Alan Catterall.' },
  {
    id: 'b03',
    startSec: 4.40,
    endSec: 10.30,
    text: 'Darasal factory mein ek bade se oven ko repair karne ke dauran, kisi dushman ne bahar se oven ka darwaza band kar diya aur oven ko start kar diya.',
  },
  {
    id: 'b04',
    startSec: 10.35,
    endSec: 16.50,
    text: 'Jiske baad woh madad ke liye kaafi chillaye, aur apne haathon se darwaze ko bahut thoke.',
  },
  {
    id: 'b05',
    startSec: 16.55,
    endSec: 21.40,
    text: 'Lekin factory mein doosre machines ki aawaazon ki wajah se, unki aawaaz koi nahi sun paa raha tha.',
  },
  {
    id: 'b06',
    startSec: 21.50,
    endSec: 26.80,
    text: 'Baad mein jab unhone kaala dhuaan dekha, to darwaza kholte hi unhe Alan ki laash padi hui mili.',
  },
  { id: 'b07', startSec: 26.90, endSec: 28.45, text: 'Number two, Paul Walker.' },
  {
    id: 'b08',
    startSec: 28.50,
    endSec: 32.35,
    text: 'Darasal ek din roz ki tarah woh apni Porsche car se kisi event mein jaa rahe the.',
  },
  {
    id: 'b09',
    startSec: 32.40,
    endSec: 36.25,
    text: 'Us din mausam bilkul saaf tha, to unke dost ne gaadi tez chalane ka socha.',
  },
  {
    id: 'b10',
    startSec: 36.30,
    endSec: 40.95,
    text: 'Jiski wajah se unki speed 65 kilometer per hour se 160 kilometer per hour tak pahunch gayi.',
  },
  {
    id: 'b11',
    startSec: 41.00,
    endSec: 45.75,
    text: 'Aur pata hai, kuch din pehle bahut tez baarish hui thi, jiski wajah se road kaafi slip ho raha tha.',
  },
  {
    id: 'b12',
    startSec: 45.80,
    endSec: 53.30,
    text: 'Iske baad wahi hua jiska darr tha — turn lete samay car slip ho gayi, aur pehle ek khambe se takraayi aur baad mein ek ped se.',
  },
  {
    id: 'b13',
    startSec: 53.35,
    endSec: 58.35,
    text: 'Aur car blast hone ki wajah se Paul Walker, saath hi unke dost ki turant maut ho gayi.',
  },
];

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

async function buildFoleySfx(): Promise<Array<{ path: string; startSec: number; gain: number }>> {
  let seed = 88421;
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
    const pth = path.join(WORK_DIR, `sfx_${name}.wav`);
    await writeStereoWav(L, R, SR, pth);
    return pth;
  };

  const whoosh = await make('whoosh', 0.45, (t, p) => {
    const env = Math.sin(p * Math.PI);
    const s = (rand() * 0.45 + Math.sin(2 * Math.PI * (240 - p * 120) * t) * 0.25) * env * 0.55;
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
    const s = (Math.sin(2 * Math.PI * 135 * t) * 0.65 + rand() * 0.35 + Math.sin(2 * Math.PI * 420 * t) * 0.2) * env * 0.72;
    return [s, s * 0.95];
  });
  const shredder = await make('shredder', 3.0, (t, p) => {
    const env = Math.min(1, p * 10) * Math.min(1, (1 - p) * 8);
    const low = Math.sin(2 * Math.PI * (52 + Math.sin(t * 7) * 8) * t) * 0.24;
    const teeth = Math.sign(Math.sin(2 * Math.PI * 145 * t)) * 0.11;
    const grit = rand() * 0.28;
    const s = (low + teeth + grit) * env * 0.44;
    return [s * 0.95, s * 1.05];
  });
  const smokeHiss = await make('smoke_hiss', 1.9, (t, p) => {
    const env = Math.min(1, p * 8) * Math.exp(-p * 1.4);
    const s = rand() * 0.32 * env;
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
    const s = eng * env * 0.42;
    return [s * 1.02, s * 0.98];
  });
  const rain = await make('rain', 4.6, (_t, p) => {
    const env = Math.min(1, p * 8) * Math.min(1, (1 - p) * 8);
    const s = rand() * 0.18 * env;
    return [s * 0.95, s * 1.05];
  });
  const tireSkid = await make('tire_skid', 2.4, (t, p) => {
    const env = Math.min(1, p * 16) * Math.exp(-p * 1.15);
    const s =
      (Math.sin(2 * Math.PI * (1420 + Math.sin(t * 8) * 60) * t) * 0.18 +
        Math.sin(2 * Math.PI * (2180 + Math.sin(t * 11) * 70) * t) * 0.12 +
        rand() * 0.24) *
      env *
      0.5;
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
    { path: ovenSlam, startSec: 8.15, gain: 0.92 },
    { path: doorBang, startSec: 12.2, gain: 0.72 },
    { path: doorBang, startSec: 12.85, gain: 0.68 },
    { path: doorBang, startSec: 13.5, gain: 0.74 },
    { path: doorBang, startSec: 14.3, gain: 0.65 },
    { path: doorBang, startSec: 15.05, gain: 0.70 },
    { path: shredder, startSec: 16.9, gain: 0.60 },
    { path: smokeHiss, startSec: 22.0, gain: 0.62 },
    { path: whoosh, startSec: 26.85, gain: 0.62 },
    { path: carRev, startSec: 29.2, gain: 0.62 },
    { path: rain, startSec: 40.9, gain: 0.55 },
    { path: tireSkid, startSec: 47.0, gain: 0.78 },
    { path: impact, startSec: 50.4, gain: 0.66 },
    { path: impact, startSec: 53.0, gain: 0.95 },
  ];
}

async function synthBeat(text: string, idx: number): Promise<Buffer> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await synthesizeUniformBaritoneWav(text);
    console.log(`[FATES-VO] Beat ${idx + 1}/${BEATS.length} attempt ${attempt}: cache=${res.fromCache}, fallback=${Boolean(res.usedFallback)}, bytes=${res.buf.length}`);
    if (!res.usedFallback) return res.buf;
    await new Promise((r) => setTimeout(r, 2500));
  }
  throw new Error(`Gemini Charon TTS fell back on beat ${idx + 1} after 3 attempts`);
}

async function main(): Promise<void> {
  await fs.mkdir(WORK_DIR, { recursive: true });
  await fs.mkdir(OUT_DIR, { recursive: true });

  // Export crisp 1080x1920 JPEG start-frame cover thumbnail
  await runCmd('ffmpeg', [
    '-y',
    '-i',
    COVER_SRC,
    '-vf',
    'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920',
    '-q:v',
    '2',
    COVER_OUT,
  ]);
  console.log(`[FATES-VO] Cover thumb exported: ${COVER_OUT}`);

  const voiceInputs: Array<{ path: string; startSec: number; gain: number }> = [];
  for (let i = 0; i < BEATS.length; i++) {
    const b = BEATS[i];
    const rawWav = path.join(WORK_DIR, `${b.id}_raw.wav`);
    let exists = false;
    try {
      await fs.access(rawWav);
      exists = true;
    } catch {
      exists = false;
    }
    if (!exists) {
      const buf = await synthBeat(b.text, i);
      await fs.writeFile(rawWav, buf);
      await new Promise((r) => setTimeout(r, 300));
    } else {
      console.log(`[FATES-VO] Beat ${i + 1}/${BEATS.length} reused cached ${b.id}_raw.wav`);
    }

    const rawDur = (await probeMedia(rawWav)).durationSec;
    const slotDur = Math.max(1.2, b.endSec - b.startSec - 0.08);
    let tempo = rawDur / slotDur;
    tempo = Math.max(0.95, Math.min(1.38, tempo));
    const normWav = path.join(WORK_DIR, `${b.id}_norm.wav`);
    await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawWav, '-af', `atempo=${tempo.toFixed(3)}`, '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', normWav]);
    const finalDur = (await probeMedia(normWav)).durationSec;
    console.log(`[FATES-VO] ${b.id}: raw=${rawDur.toFixed(2)}s -> slot=${slotDur.toFixed(2)}s -> tempo=${tempo.toFixed(2)}x -> out=${finalDur.toFixed(2)}s @ ${b.startSec.toFixed(2)}s`);
    voiceInputs.push({ path: normWav, startSec: b.startSec, gain: 1.9 });
  }

  const sfxInputs = await buildFoleySfx();
  const voiceTrack = path.join(WORK_DIR, 'voice_track.wav');
  const sfxTrack = path.join(WORK_DIR, 'sfx_track.wav');
  const rawMix = path.join(WORK_DIR, 'raw_mix.wav');

  await assembleStereoPcmTrack(voiceInputs, TOTAL_DUR_SEC, voiceTrack);
  await assembleStereoPcmTrack(sfxInputs, TOTAL_DUR_SEC, sfxTrack);

  // Voice-only normalized export
  await runCmd('ffmpeg', [
    '-y',
    '-threads',
    '1',
    '-i',
    voiceTrack,
    '-af',
    'loudnorm=I=-14:TP=-1.0:LRA=7',
    '-c:a',
    'libmp3lame',
    '-b:a',
    '192k',
    VOICE_ONLY_MP3,
  ]);

  // Pure Voice + Foley SFX (ZERO background music!)
  const mixFilter =
    '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=2[vsc][vmix];' +
    '[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.88[sfx];' +
    '[sfx][vsc]sidechaincompress=threshold=0.030:ratio=2.2:attack=10:release=160[sfx_duck];' +
    '[vmix][sfx_duck]amix=inputs=2:duration=first:dropout_transition=1:normalize=0,alimiter=limit=0.96[outa]';

  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', voiceTrack, '-i', sfxTrack, '-filter_complex', mixFilter, '-map', '[outa]', '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', rawMix]);
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', rawMix, '-af', 'loudnorm=I=-14:TP=-1.0:LRA=7', '-ar', String(SR), '-ac', '2', '-c:a', 'pcm_s16le', FINAL_WAV]);
  await runCmd('ffmpeg', ['-y', '-threads', '1', '-i', FINAL_WAV, '-c:a', 'libmp3lame', '-b:a', '192k', FINAL_MP3]);

  const p = await probeMedia(FINAL_WAV);
  console.log(`[FATES-VO] MASTER READY: ${p.durationSec.toFixed(2)}s | ${FINAL_WAV} | ${FINAL_MP3} | ${VOICE_ONLY_MP3}`);
}

main().catch((err) => {
  console.error('[FATES-VO] FAILED:', err);
  process.exit(1);
});
