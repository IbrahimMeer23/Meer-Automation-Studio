import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { GoogleGenAI, Modality, ThinkingLevel, Type } from '@google/genai';

const execFileAsync = promisify(execFile);
import type {
  CategoryConfig,
  ColabStoryPlan,
  DubSegment,
  FacelessScriptPlan,
  OutlineIdea,
  ReactionPlan,
  ReactionResearchResult,
  VideoFormat,
} from './types.ts';

let cachedClient: GoogleGenAI | null = null;
const cachedTtsClients = new Map<string, GoogleGenAI>();

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

function getTtsClient(apiVersion: 'v1beta' | 'v1alpha'): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  let c = cachedTtsClients.get(apiVersion);
  if (!c) {
    c = new GoogleGenAI({
      apiKey,
      apiVersion,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedTtsClients.set(apiVersion, c);
  }
  return c;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
    ),
  ]);
}

async function generateContentResilient(
  params: Parameters<GoogleGenAI['models']['generateContent']>[0]
) {
  const ai = getGeminiClient();
  const modelsToTry = Array.from(new Set([params.model, 'gemini-3.1-flash-lite', 'gemini-4-hydrogen']));
  let lastError: unknown = null;

  for (const modelName of modelsToTry) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const thinkingLevel =
          modelName === 'gemini-3.1-flash-lite' ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW;
        return await withTimeout(
          ai.models.generateContent({
            ...params,
            model: modelName,
            config: {
              ...params.config,
              thinkingConfig: { thinkingLevel },
            },
          }),
          75000,
          `generateContent(${modelName})`
        );
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient = /503|429|UNAVAILABLE|overloaded|high demand|ECONNRESET|ETIMEDOUT|timed out/i.test(msg);
        if (!isTransient) throw err;
        await new Promise((r) => setTimeout(r, 1800 * attempt));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export async function generateTenIdeas(params: {
  category: CategoryConfig;
  customCategoryName?: string;
  topic: string;
  durationTarget: string;
  excludeHeadlines?: string[];
}): Promise<OutlineIdea[]> {
  const ai = getGeminiClient();
  const effectiveCategory =
    params.category.id === 7 && params.customCategoryName?.trim()
      ? params.customCategoryName.trim()
      : params.category.name;

  const excludeClause =
    params.excludeHeadlines && params.excludeHeadlines.length > 0
      ? `\nDO NOT repeat or closely paraphrase any of these previously shown headlines:\n- ${params.excludeHeadlines.join('\n- ')}`
      : '';

  const prompt = `You are the lead investigative script producer for the Pakistani YouTube documentary channel "Mr Meer Official" (style: Dhruv Rathee / Vox / Johnny Harris).
Generate EXACTLY 10 unique, high-retention video items for:
- Category: ${effectiveCategory}
- Topic: ${params.topic}
- Target Video Duration: ${params.durationTarget}
${excludeClause}

Rules:
1. All headlines and narration hooks MUST be in crisp, energetic Pakistani Roman Urdu (easy to read, natural everyday conversational Urdu in English script).
2. Use In-Media-Res suspense hooks — NEVER generic openings like "Aaj hum baat karenge". Start straight inside a shocking number, a real historical twist, or a 2 AM relatable mystery ("Raat ke 2 baje jab...", "99% log is haqeeqat se anjaan hain...", "Kya aap jaante hain ke sirf 10 second mein...").
3. Describe an exact matching REAL moving video scene for stock video search (space, ocean, city, laboratory, ancient ruins, server room, money, crowd — never generic still-photo ideas) plus 2-3 clean English stock search keywords.
4. Add a short note where a 1.5-3s viral meme reaction video cut or Highlighter Proof Card fits naturally (or "None" if serious).`;

  const response = await generateContentResilient({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            number: { type: Type.INTEGER },
            headline: {
              type: Type.STRING,
              description: 'Short punchy Roman Urdu headline (3-6 words) for transition card',
            },
            narrationHook: {
              type: Type.STRING,
              description: '1-line Roman Urdu narration hook with suspense',
            },
            visualScene: {
              type: Type.STRING,
              description: 'Exact matching real moving video scene description',
            },
            memeCutNote: {
              type: Type.STRING,
              description: 'Optional short viral meme reaction cut idea or None',
            },
            searchKeywords: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 crisp English keywords to query NASA/Wikimedia/Mixkit moving video libraries',
            },
          },
          required: ['number', 'headline', 'narrationHook', 'visualScene', 'memeCutNote', 'searchKeywords'],
        },
      },
    },
  });

  const raw = (response.text ?? '[]').trim();
  const parsed = JSON.parse(raw) as OutlineIdea[];
  return parsed.slice(0, 10).map((item, idx) => ({
    ...item,
    number: idx + 1,
  }));
}

export async function generateProductionScript(params: {
  category: CategoryConfig;
  customCategoryName?: string;
  topic: string;
  durationTarget: string;
  selectedIdeas: OutlineIdea[];
}): Promise<FacelessScriptPlan> {
  const ai = getGeminiClient();
  const effectiveCategory =
    params.category.id === 7 && params.customCategoryName?.trim()
      ? params.customCategoryName.trim()
      : params.category.name;

  const targetSecondsHint = Math.max(45, parseDurationHintSeconds(params.durationTarget));
  const perSegmentWords = Math.max(
    36,
    Math.min(
      240,
      Math.round((targetSecondsHint * 2.95) / Math.max(1, params.selectedIdeas.length + 1))
    )
  );

  const prompt = `Write a complete, ultra-engaging Pakistani YouTube investigative documentary script in natural human conversational Roman Urdu for channel "Mr Meer Official" (Dhruv Rathee / Vox / MagnatesMedia quality — zero robotic AI phrasing, 100% factual).
Category: ${effectiveCategory}
Topic: ${params.topic}
Target Duration: ${params.durationTarget} (MUST write ~${perSegmentWords} spoken words per segment — never short summaries — so total video length reliably meets ${params.durationTarget})

Selected Outline Items to produce in exact order:
${params.selectedIdeas.map((it) => `${it.number}. ${it.headline} | Hook: ${it.narrationHook} | Scene: ${it.visualScene} | Meme: ${it.memeCutNote}`).join('\n')}

Mandatory Documentary Rules:
1. IN-MEDIA-RES COLD OPEN (7-12 seconds spoken): NEVER open with "Assalam-o-Alaikum dosto aaj hum baat karenge". Start straight inside a gripping human scene or shocking statistic ("Raat ke do baje...", "99% log is haqeeqat se anjaan hain..."), build an open curiosity loop, and then weave in "Mr Meer Official" with high energy. Provide 3 short English real-footage search queries for fast 2-3s pattern-interrupt cuts.
2. SEGMENTS: For each selected item, write deeply human, eye-opening, legally accurate Roman Urdu narration (~${perSegmentWords} words per segment) packed with concrete dates, percentages, economic numbers, policy/research insights, and dramatic storytelling. Include 3-4 specific English moving-video search queries matching the spoken beats every 3-4 seconds, and an optional short memeLabel (only when a punchline/shock cut fits, else "None").
3. AMAZING OUTRO (9-13 seconds spoken): High-retention ending posing a sharp thought-provoking question for viewers to answer in the comments, plus a punchy Subscribe & Like CTA for "Mr Meer Official".
4. THUMBNAIL HEADLINE (1+1=3 Curiosity Gap): Write ONLY 3-5 bold uppercase Roman Urdu words that create intrigue WITHOUT repeating the full title (e.g., "ASLI JAAL KYA HAI?", "70% CONTROL KISKA?", "YEH RAAZ CHHUPAYA GAYA!").`;

  const response = await generateContentResilient({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          videoTitle: { type: Type.STRING },
          thumbnailHeadline: { type: Type.STRING },
          introHook: { type: Type.STRING },
          introVisualQueries: { type: Type.ARRAY, items: { type: Type.STRING } },
          segments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                index: { type: Type.INTEGER },
                headline: { type: Type.STRING },
                narration: { type: Type.STRING },
                visualQueries: { type: Type.ARRAY, items: { type: Type.STRING } },
                memeLabel: { type: Type.STRING },
              },
              required: ['index', 'headline', 'narration', 'visualQueries'],
            },
          },
          outroCta: { type: Type.STRING },
        },
        required: ['videoTitle', 'thumbnailHeadline', 'introHook', 'introVisualQueries', 'segments', 'outroCta'],
      },
    },
  });

  return JSON.parse((response.text ?? '{}').trim()) as FacelessScriptPlan;
}

function estimateWavF0Hz(wavBuf: Buffer): number | null {
  if (wavBuf.length < 4096) return null;
  let dataOffset = 44;
  for (let i = 12; i < Math.min(wavBuf.length - 8, 256); i++) {
    if (wavBuf[i] === 0x64 && wavBuf[i + 1] === 0x61 && wavBuf[i + 2] === 0x74 && wavBuf[i + 3] === 0x61) {
      dataOffset = i + 8;
      break;
    }
  }
  const hasRiff = wavBuf.subarray(0, 4).toString('ascii') === 'RIFF';
  const sr = hasRiff ? (wavBuf.readUInt32LE(24) || 24000) : 24000;
  const startOffset = hasRiff ? dataOffset : 0;
  const totalSamples = Math.floor((wavBuf.length - startOffset) / 2);
  const win = Math.floor(sr * 0.035);
  const hop = Math.floor(sr * 0.14);
  const minLag = Math.floor(sr / 290);
  const maxLag = Math.floor(sr / 65);
  const f0s: number[] = [];

  for (let start = 0; start + win + maxLag < totalSamples && f0s.length < 36; start += hop) {
    let e0 = 0;
    for (let i = 0; i < win; i++) {
      const s = wavBuf.readInt16LE(startOffset + (start + i) * 2) / 32768;
      e0 += s * s;
    }
    if (e0 / win < 0.0025) continue;
    let bestLag = 0;
    let bestR = 0;
    for (let lag = minLag; lag <= maxLag; lag += 2) {
      let c = 0;
      let e1 = 0;
      let e2 = 0;
      for (let i = 0; i < win; i += 2) {
        const s1 = wavBuf.readInt16LE(startOffset + (start + i) * 2) / 32768;
        const s2 = wavBuf.readInt16LE(startOffset + (start + i + lag) * 2) / 32768;
        c += s1 * s2;
        e1 += s1 * s1;
        e2 += s2 * s2;
      }
      const r = c / (Math.sqrt(e1 * e2) + 1e-9);
      if (r > bestR) {
        bestR = r;
        bestLag = lag;
      }
    }
    if (bestR > 0.72 && bestLag > 0) {
      f0s.push(sr / bestLag);
    }
  }
  if (f0s.length < 5) return null;
  f0s.sort((a, b) => a - b);
  return f0s[Math.floor(f0s.length / 2)];
}

function wrapPcmAsWavIfRaw(buf: Buffer, mimeType?: string): Buffer {
  if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'RIFF') {
    return buf;
  }
  const rateMatch = mimeType?.match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + buf.length, 4);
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
  header.writeUInt32LE(buf.length, 40);
  return Buffer.concat([header, buf]);
}

let studioTtsQuotaBlockedUntil = 0;

export async function synthesizeVoiceWav(params: {
  text: string;
  voiceName: 'Puck' | 'Zephyr' | 'Charon' | 'Fenrir' | 'Kore';
  style: string;
  strictGeminiOnly?: boolean;
}): Promise<Buffer> {
  const cleanText = params.text.replace(/\s+/g, ' ').trim();
  if (!cleanText) {
    throw new Error('Empty TTS text provided.');
  }

  const isMaleVoice = params.voiceName === 'Charon' || params.voiceName === 'Fenrir' || params.voiceName === 'Puck';
  const cacheDir = path.resolve(process.cwd(), '.work', '.tts_cache');
  await fs.mkdir(cacheDir, { recursive: true });
  const cacheKey = crypto
    .createHash('sha1')
    .update(`v4|${params.voiceName}|${cleanText}`)
    .digest('hex');
  const cachePath = path.join(cacheDir, `${cacheKey}.wav`);
  try {
    const cached = await fs.readFile(cachePath);
    const hdrLatin1 = cached.subarray(0, 128).toString('latin1');
    const isFallbackCached = hdrLatin1.includes('LIST') && !hdrLatin1.includes('Lavf');
    if (cached.length > 4096 && !isFallbackCached) {
      const f0 = estimateWavF0Hz(cached);
      if (!isMaleVoice || !f0 || f0 < 172) {
        return cached;
      }
    }
  } catch {
    // cache miss
  }

  let spokenText = cleanText.replace(/\bMr Meer Official\b/gi, 'Mister Meer Official');
  if (Date.now() >= studioTtsQuotaBlockedUntil) {
    try {
      const translitResp = await generateContentResilient({
        model: 'gemini-3.1-flash-lite',
        contents: `Convert this Pakistani Roman Urdu voiceover into clean, natural Pakistani Urdu script (اردو) for a human narrator.
RULES:
1. Output ONLY the spoken text — NO parentheses, NO duplicate translations.
2. Keep English tech/brand words in Latin letters ("YouTube", "AI", "Mister Meer Official", "Watch Time", "Shorts", "Google", "comment", "like", "subscribe").
3. Use natural commas/stops (، ؟ ۔) for human pacing.

Script:
${spokenText}`,
      });
      if (translitResp.text?.trim()) {
        spokenText = translitResp.text.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/429|RESOURCE_EXHAUSTED|limit:\s*0|quota/i.test(msg)) {
        studioTtsQuotaBlockedUntil = Date.now() + 8 * 60 * 1000;
      }
    }
  }

  const models: Array<{ model: string; waitMsOnRpm: number; supportsStyle: boolean }> = [
    { model: 'gemini-3.8-flash-tts', waitMsOnRpm: 4500, supportsStyle: true },
    { model: 'gemini-3.8-flash-lite-tts', waitMsOnRpm: 4500, supportsStyle: true },
    { model: 'gemini-2.5-flash-preview-tts', waitMsOnRpm: 6000, supportsStyle: false },
  ];

  const ttsAi = getTtsClient('v1beta');
  let lastError: unknown = null;
  let quotaFailures = 0;

  if (Date.now() >= studioTtsQuotaBlockedUntil) {
    for (const cfg of models) {
      if (Date.now() < studioTtsQuotaBlockedUntil) break;
      for (let pass = 1; pass <= 2; pass++) {
        try {
          const partPayload = cfg.supportsStyle
            ? { text: spokenText, speechMetadata: { style: params.style } }
            : { text: spokenText };
          const response = await withTimeout(
            ttsAi.models.generateContent({
              model: cfg.model,
              contents: [{ role: 'user', parts: [partPayload] }],
              config: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: params.voiceName,
                    },
                  },
                },
              },
            }),
            32000,
            `tts(${cfg.model})`
          );

          const inlinePart = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
          if (inlinePart?.data) {
            const rawBuf = Buffer.from(inlinePart.data, 'base64');
            const wavBuf = wrapPcmAsWavIfRaw(rawBuf, inlinePart.mimeType);
            const f0 = estimateWavF0Hz(wavBuf);
            if (isMaleVoice && f0 && f0 > 172) {
              console.warn(`[TTS] ${cfg.model}/${params.voiceName} returned high pitch (${f0.toFixed(1)}Hz), retrying...`);
              lastError = new Error(`High pitch detected (${f0.toFixed(1)}Hz)`);
              await new Promise((r) => setTimeout(r, 1200));
              continue;
            }
            await fs.writeFile(cachePath, wavBuf).catch(() => {});
            return wavBuf;
          }
          throw new Error(`Gemini TTS (${cfg.model}) returned no audio payload.`);
        } catch (err) {
          lastError = err;
          const msg = err instanceof Error ? err.message : String(err);
          console.warn(`[TTS] ${cfg.model} pass ${pass} failed: ${msg.slice(0, 140)}`);
          if (/GenerateRequestsPerDay|limit:\s*0|PERMISSION_DENIED/i.test(msg)) {
            quotaFailures += 1;
            if (quotaFailures >= 2) {
              studioTtsQuotaBlockedUntil = Date.now() + 8 * 60 * 1000;
            }
            break;
          }
          if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
            quotaFailures += 1;
            if (quotaFailures >= 2) {
              studioTtsQuotaBlockedUntil = Date.now() + 8 * 60 * 1000;
              break;
            }
          }
          const isRpmOrBusy = /503|429|UNAVAILABLE|overloaded|high demand|timed out|RESOURCE_EXHAUSTED/i.test(msg);
          if (pass < 2 && isRpmOrBusy) {
            await new Promise((r) => setTimeout(r, cfg.waitMsOnRpm));
            continue;
          }
          break;
        }
      }
    }
  }

  // Natural voice fallback via Gemini 4 Live API (Charon) ONLY when quota isn't exhausted
  if (Date.now() >= studioTtsQuotaBlockedUntil) {
    try {
      const pcmChunks: Buffer[] = [];
      let doneResolve!: () => void;
      const donePromise = new Promise<void>((res) => {
        doneResolve = res;
      });
      const session = await ttsAi.live.connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: params.voiceName } } },
          systemInstruction:
            'You are a strict verbatim documentary voiceover narrator. Speak ONLY the exact text sent by the user word-for-word in a natural Pakistani adult tone. NEVER add commentary or extra words.',
        },
        callbacks: {
          onmessage: (msg) => {
            for (const p of msg.serverContent?.modelTurn?.parts ?? []) {
              if (p.inlineData?.data) pcmChunks.push(Buffer.from(p.inlineData.data, 'base64'));
            }
            if (msg.serverContent?.turnComplete) doneResolve();
          },
          onerror: () => {
            doneResolve();
          },
        },
      });
      session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: `READ VERBATIM ONLY:\n${spokenText}` }] }],
        turnComplete: true,
      });
      await Promise.race([donePromise, new Promise((r) => setTimeout(r, 26000))]);
      session.close();

      const pcm = Buffer.concat(pcmChunks);
      if (pcm.length >= 24000) {
        const wavBuf = wrapPcmAsWavIfRaw(pcm, 'audio/pcm;rate=24000');
        const f0 = estimateWavF0Hz(wavBuf);
        if (!isMaleVoice || !f0 || f0 < 172) {
          await fs.writeFile(cachePath, wavBuf).catch(() => {});
          return wavBuf;
        }
      }
    } catch (liveErr) {
      console.warn(`[TTS] gemini-4-live fallback failed: ${liveErr instanceof Error ? liveErr.message : String(liveErr)}`);
    }
  }

  if (params.strictGeminiOnly) {
    throw lastError instanceof Error
      ? lastError
      : new Error('All Gemini TTS models failed under strictGeminiOnly mode.');
  }

  // Deep male emergency fallback ONLY if all Gemini TTS models fail; never cache fallback WAVs
  try {
    return await synthesizeUrduFallbackWav(cleanText, params.voiceName, cacheKey);
  } catch (fallbackErr) {
    throw lastError instanceof Error
      ? lastError
      : new Error(fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr));
  }
}

async function synthesizeUrduFallbackWav(
  romanUrduText: string,
  voiceName: 'Puck' | 'Zephyr' | 'Charon' | 'Fenrir' | 'Kore',
  cacheKey: string
): Promise<Buffer> {
  let urduText = romanUrduText;
  try {
    const translitResp = await generateContentResilient({
      model: 'gemini-3.1-flash-lite',
      contents: `Convert this Pakistani Roman Urdu voiceover script into natural Pakistani Urdu script (اردو) for an Urdu text-to-speech engine.
STRICT RULES:
1. Output ONLY the final spoken text — NO explanations, NO parentheses, NO duplicate translations (NEVER write both "WhatsApp (واٹس ایپ)" or "Mr Meer Official (مسٹر میر آفیشل)" — write each term ONCE!).
2. Keep English loanwords and brand names in clean English Latin letters inside the Urdu sentence so pronunciation is natural Pakistani conversational Urdu: "Mr Meer Official", "YouTube", "WhatsApp", "Facebook", "TikTok", "AI", "Deepfake", "Deepfakes", "Arup", "Hong Kong", "video", "audio", "call", "system", "software", "detector", "security", "bank", "helpline", "biometric", "digital", "watermark", "secret code word", "comment", "like", "subscribe", "verify", "fake", "live", "online", "spam", "million", "dollar".
3. Write "Dosto" cleanly as "پیارے دوستو،" and ensure "khula" is "کھُل کر سامنے آیا" and "ban sakegi" is "بَن سکے گی" so no word is misread.
4. Keep natural punctuation (، ، ؟ ۔) for smooth pauses.

Script:
${romanUrduText}`,
    });
    if (translitResp.text?.trim()) {
      urduText = translitResp.text
        .replace(/\([^)]*\)/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }
  } catch {
    urduText = romanUrduText.replace(/\s+/g, ' ').trim();
  }
  const chunks = splitTtsChunks(urduText, 165);
  const tmpDir = path.join('/tmp', `gtts_${cacheKey}`);
  await fs.mkdir(tmpDir, { recursive: true });

  try {
    const mp3Paths: string[] = [];
    for (let i = 0; i < chunks.length; i++) {
      const q = encodeURIComponent(chunks[i]);
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ur&q=${q}`;
      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        },
      });
      if (!res.ok) {
        throw new Error(`Urdu TTS HTTP ${res.status}`);
      }
      const mp3Buf = Buffer.from(await res.arrayBuffer());
      if (mp3Buf.length < 256) continue;
      const p = path.join(tmpDir, `c_${i}.mp3`);
      await fs.writeFile(p, mp3Buf);
      mp3Paths.push(p);
    }

    if (mp3Paths.length === 0) {
      throw new Error('Urdu TTS returned empty audio.');
    }

    const listPath = path.join(tmpDir, 'list.txt');
    await fs.writeFile(
      listPath,
      mp3Paths.map((p) => `file '${p}'`).join('\n'),
      'utf8'
    );
    const outWav = path.join(tmpDir, 'out.wav');
    // Smooth studio rubberband baritone transpose matching Charon (~120 Hz) without asetrate metallic artifacts
    const isMale = voiceName === 'Charon' || voiceName === 'Fenrir' || voiceName === 'Puck';
    const pitchFactor = voiceName === 'Charon' || voiceName === 'Fenrir' ? 0.70 : isMale ? 0.76 : 1.0;
    const af =
      pitchFactor < 1.0
        ? `rubberband=pitch=${pitchFactor.toFixed(2)}:tempo=1.05:pitchq=quality:transients=crisp,highpass=f=80,equalizer=f=130:width_type=h:width=100:g=3.0,equalizer=f=340:width_type=h:width=160:g=-2.8,equalizer=f=2400:width_type=h:width=1000:g=2.4,acompressor=threshold=-16dB:ratio=3`
        : 'aresample=24000,atempo=1.06,highpass=f=85,acompressor=threshold=-16dB:ratio=3';

    await execFileAsync('ffmpeg', [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      listPath,
      '-af',
      af,
      '-ar',
      '24000',
      '-ac',
      '1',
      '-c:a',
      'pcm_s16le',
      outWav,
    ]);
    return await fs.readFile(outWav);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

function splitTtsChunks(text: string, maxLen: number): string[] {
  const sentences = text.split(/(?<=[۔.!?،,])\s+/);
  const chunks: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if ((cur + ' ' + s).trim().length <= maxLen) {
      cur = (cur + ' ' + s).trim();
    } else {
      if (cur) chunks.push(cur);
      if (s.length <= maxLen) {
        cur = s;
      } else {
        const words = s.split(/\s+/);
        cur = '';
        for (const w of words) {
          if ((cur + ' ' + w).trim().length <= maxLen) {
            cur = (cur + ' ' + w).trim();
          } else {
            if (cur) chunks.push(cur);
            cur = w;
          }
        }
      }
    }
  }
  if (cur) chunks.push(cur);
  return chunks.filter(Boolean);
}

export async function transcribeAndTranslateToRomanUrdu(params: {
  audioBuffer: Buffer;
  mimeType: string;
  totalDurationSec: number;
}): Promise<DubSegment[]> {
  const ai = getGeminiClient();

  const transcriptionResp = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.audioBuffer.toString('base64'),
          },
        },
        {
          text: 'Transcribe every spoken line in this audio accurately with approximate timestamps.',
        },
      ],
    },
  });

  const transcriptText = (transcriptionResp.text ?? '').trim();

  const translationPrompt = `You are a strict faithful video dubbing translator.
Convert the following transcript into timed Pakistani Roman Urdu dub segments spanning 0 to ${params.totalDurationSec.toFixed(1)} seconds.
CRITICAL RULES:
- Faithfully translate ONLY the original spoken content into natural Pakistani Roman Urdu.
- Do NOT add any intros, channel names, outros, CTAs, or commentary.
- Keep each segment concise enough to be spoken within [startSec, endSec].
- Ensure startSec < endSec <= ${params.totalDurationSec.toFixed(1)} and segments do not overlap.

Transcript:
${transcriptText || 'No clear speech detected — summarize visual pace concisely.'}`;

  const dubResp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: translationPrompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            startSec: { type: Type.NUMBER },
            endSec: { type: Type.NUMBER },
            originalText: { type: Type.STRING },
            romanUrduText: { type: Type.STRING },
          },
          required: ['startSec', 'endSec', 'originalText', 'romanUrduText'],
        },
      },
    },
  });

  const raw = JSON.parse((dubResp.text ?? '[]').trim()) as DubSegment[];
  return raw
    .filter((s) => s.romanUrduText.trim().length > 0 && s.endSec > s.startSec)
    .map((s) => ({
      ...s,
      startSec: Math.max(0, s.startSec),
      endSec: Math.min(params.totalDurationSec, s.endSec),
    }));
}

export async function researchTopicForReaction(params: {
  topicOrUrl: string;
  notes?: string;
}): Promise<ReactionResearchResult> {
  const ai = getGeminiClient();

  const searchResp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Research this video/drama/viral topic deeply using Google Search so a Pakistani YouTuber can make a rich, informed reaction video:
Topic / Link: ${params.topicOrUrl}
Additional Context: ${params.notes || 'None'}

Find:
1. Exact title, full story context, character names, and key plot twists or viral controversy.
2. What public debates and audience opinions exist around it.
3. Realistic examples of top audience comments/sentiment people are posting online about this exact topic.`,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const groundingChunks = searchResp.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources = groundingChunks
    .map((c: { web?: { title?: string; uri?: string } }) => ({
      title: c.web?.title || 'Source',
      uri: c.web?.uri || '',
    }))
    .filter((s: { uri: string }) => s.uri.length > 0)
    .slice(0, 6);

  const structuredResp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Convert this research dossier into structured JSON for a Pakistani YouTube reaction creator ("Mr Meer Official"):
Research Notes:
${searchResp.text ?? ''}

Create:
- topicTitle: Clear title of the video/drama/topic
- storySummary: Concise factual context
- keyCharacters: Array of main character or creator names
- publicDebates: Array of 3-4 real public talking points
- audienceComments: Array of 3 authentic YouTube-style audience comments reflecting real public reactions, each with author, @handle, likes (e.g. "4.2K"), commentText, and a witty/honest Roman Urdu hostReaction.`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          topicTitle: { type: Type.STRING },
          storySummary: { type: Type.STRING },
          keyCharacters: { type: Type.ARRAY, items: { type: Type.STRING } },
          publicDebates: { type: Type.ARRAY, items: { type: Type.STRING } },
          audienceComments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                author: { type: Type.STRING },
                handle: { type: Type.STRING },
                likes: { type: Type.STRING },
                commentText: { type: Type.STRING },
                hostReaction: { type: Type.STRING },
              },
              required: ['author', 'handle', 'likes', 'commentText', 'hostReaction'],
            },
          },
        },
        required: ['topicTitle', 'storySummary', 'keyCharacters', 'publicDebates', 'audienceComments'],
      },
    },
  });

  const parsed = JSON.parse((structuredResp.text ?? '{}').trim()) as Omit<ReactionResearchResult, 'sources'>;
  return {
    ...parsed,
    sources,
  };
}

export async function generateReactionPlan(params: {
  research: ReactionResearchResult;
  clipDurationSec: number;
}): Promise<ReactionPlan> {
  const ai = getGeminiClient();
  const numBeats = Math.max(2, Math.min(5, Math.floor(params.clipDurationSec / 18)));
  const spacing = params.clipDurationSec / (numBeats + 1);

  const prompt = `Create a Pro Reaction Video Script (Triggered Insaan / Fukra Insaan + Deep Story Breakdown style) for "Mr Meer Official" in natural Pakistani Roman Urdu.

Topic: ${params.research.topicTitle}
Story Context: ${params.research.storySummary}
Characters: ${params.research.keyCharacters.join(', ')}
Public Debates: ${params.research.publicDebates.join(' | ')}
Clip Duration: ${params.clipDurationSec.toFixed(1)} seconds

STRICT RULES:
1. SPOILER-FREE HUMAN INTRO (10-14s spoken):
   - Start casually like talking to friends: "Assalam-o-Alaikum dosto, kya haal chaal hain?"
   - Name the topic with light curiosity and ZERO PLOT SPOILERS (NEVER reveal endings or twists in the intro!).
   - Natural CTA + kickoff: Ask viewers to Subscribe to Mr Meer Official, Like, and drop a comment, then start the video.
2. SELECTIVE SPACED REACTIONS (${numBeats} beats spaced ~${spacing.toFixed(0)}s apart):
   - Let 75-85% of the original clip play smoothly.
   - NO generic filler lines ("hero ki entry hui", "larki udaas hai"). Use real character names, real-world logic, honest opinions, bold predictions, and viewer comment questions!
   - Pick an effect for each beat: 'zoom' | 'flip' | 'shake' | 'normal'.
3. THUMBNAIL HEADLINE: 3-4 punchy uppercase words for a viral reaction thumbnail.`;

  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          videoTitle: { type: Type.STRING },
          thumbnailHeadline: { type: Type.STRING },
          spoilerFreeIntro: { type: Type.STRING },
          beats: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                triggerTimeSec: { type: Type.NUMBER },
                effect: { type: Type.STRING },
                reactionText: { type: Type.STRING },
                predictionOrQuestion: { type: Type.STRING },
              },
              required: ['triggerTimeSec', 'effect', 'reactionText', 'predictionOrQuestion'],
            },
          },
          outroCta: { type: Type.STRING },
        },
        required: ['videoTitle', 'thumbnailHeadline', 'spoilerFreeIntro', 'beats', 'outroCta'],
      },
    },
  });

  const raw = JSON.parse((resp.text ?? '{}').trim()) as Omit<ReactionPlan, 'commentCards'>;
  const beats = (raw.beats ?? []).slice(0, numBeats).map((b, i) => ({
    ...b,
    triggerTimeSec: Number(((i + 1) * spacing).toFixed(2)),
    effect: (['zoom', 'flip', 'shake', 'normal'].includes(b.effect) ? b.effect : 'zoom') as
      | 'zoom'
      | 'flip'
      | 'shake'
      | 'normal',
  }));

  return {
    ...raw,
    beats,
    commentCards: params.research.audienceComments.slice(0, 3),
  };
}

function parseDurationHintSeconds(durationTarget: string): number {
  const lower = durationTarget.toLowerCase();
  const minMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:min|m\b)/);
  if (minMatch) return Math.round(Number(minMatch[1]) * 60);
  const secMatch = lower.match(/(\d+)\s*(?:sec|s\b)/);
  if (secMatch) return Number(secMatch[1]);
  return 90;
}

export async function generateColabStoryPlan(params: {
  topic: string;
  genre: string;
  sceneCount: number;
  format: VideoFormat;
}): Promise<ColabStoryPlan> {
  const count = Math.max(4, Math.min(16, params.sceneCount || 8));
  const prompt = `Create a gripping, cinematic Pakistani YouTube Story Script & Open-Source AI Video Prompt Blueprint for channel "Mr Meer Official".
Story Topic: ${params.topic}
Genre / Mood: ${params.genre}
Format: ${params.format}
Total AI Video Scenes: ${count}

Rules:
1. DABANG INTRO (7-10s spoken): Open with a scroll-stopping Pakistani Roman Urdu suspense hook and introduce "Mr Meer Official".
2. SCENES (exact array of ${count} scenes):
   - headline: Short 3-5 word Roman Urdu chapter card title.
   - romanUrduNarration: Deeply human, emotional conversational Roman Urdu storytelling (~65-95 words per scene so the full story runs several minutes cleanly).
   - aiVideoPrompt: Rich, detailed English cinematic text-to-video diffusion prompt optimized for Wan2.1-T2V-1.3B / LTX-Video (specify camera movement like "slow tracking shot", lighting, environment, consistent character look, atmospheric particles, photorealistic/cinematic 3D film animation style — NO text or watermarks).
3. AMAZING OUTRO: Emotional wrap-up asking viewers what shocked them most + Like/Subscribe CTA for "Mr Meer Official".
4. THUMBNAIL HEADLINE: 3-4 punchy uppercase words.`;

  const resp = await generateContentResilient({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          videoTitle: { type: Type.STRING },
          thumbnailHeadline: { type: Type.STRING },
          introHook: { type: Type.STRING },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                index: { type: Type.INTEGER },
                headline: { type: Type.STRING },
                romanUrduNarration: { type: Type.STRING },
                aiVideoPrompt: { type: Type.STRING },
              },
              required: ['index', 'headline', 'romanUrduNarration', 'aiVideoPrompt'],
            },
          },
          outroCta: { type: Type.STRING },
        },
        required: ['videoTitle', 'thumbnailHeadline', 'introHook', 'scenes', 'outroCta'],
      },
    },
  });

  const parsed = JSON.parse((resp.text ?? '{}').trim()) as ColabStoryPlan;
  return {
    ...parsed,
    scenes: (parsed.scenes ?? []).slice(0, count).map((s, i) => ({ ...s, index: i + 1 })),
  };
}

export function buildColabNotebookJson(plan: ColabStoryPlan, format: VideoFormat): string {
  const width = format === '9:16' ? 480 : 832;
  const height = format === '9:16' ? 832 : 480;
  const promptsPy = JSON.stringify(
    plan.scenes.map((s) => ({ index: s.index, headline: s.headline, prompt: s.aiVideoPrompt })),
    null,
    2
  );

  const notebook = {
    nbformat: 4,
    nbformat_minor: 0,
    metadata: {
      colab: {
        provenance: [],
        gpuType: 'T4',
      },
      kernelspec: {
        name: 'python3',
        display_name: 'Python 3',
      },
      accelerator: 'GPU',
    },
    cells: [
      {
        cell_type: 'markdown',
        metadata: {},
        source: [
          `# Mr Meer Official — Open-Source AI Story Video Generator (Google Colab GPU)\n`,
          `**Story:** ${plan.videoTitle}\n\n`,
          `1. Menu: **Runtime -> Change runtime type -> T4 GPU** (Free Tier works!).\n`,
          `2. Click **Runtime -> Run all**.\n`,
          `3. Clips will save to your Google Drive AND auto-download so you can upload them to Studio Preview (**AI Story Colab** tab) for Pakistani Urdu voiceover, captions & music.`,
        ],
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: [
          `# 1. Check GPU & Install Open-Source Wan2.1 Diffusers\n`,
          `!nvidia-smi\n`,
          `!pip install -q --upgrade diffusers transformers accelerate ftfy imageio[ffmpeg] sentencepiece\n`,
        ],
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: [
          `# 2. Optional: Mount Google Drive to keep generated clips safe\n`,
          `import os\n`,
          `OUT_DIR = "/content/mr_meerz_story_clips"\n`,
          `try:\n`,
          `    from google.colab import drive\n`,
          `    drive.mount('/content/drive')\n`,
          `    OUT_DIR = "/content/drive/MyDrive/MrMeerz_AI_Story_Clips"\n`,
          `except Exception:\n`,
          `    pass\n`,
          `os.makedirs(OUT_DIR, exist_ok=True)\n`,
          `print("Saving AI video clips to:", OUT_DIR)\n`,
        ],
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: [
          `# 3. Load Open-Source Wan2.1-T2V-1.3B (Runs on Free 15GB T4 GPU)\n`,
          `import torch, json\n`,
          `from diffusers import AutoencoderKLWan, WanPipeline\n`,
          `from diffusers.utils import export_to_video\n\n`,
          `model_id = "Wan-AI/Wan2.1-T2V-1.3B-Diffusers"\n`,
          `vae = AutoencoderKLWan.from_pretrained(model_id, subfolder="vae", torch_dtype=torch.float32)\n`,
          `pipe = WanPipeline.from_pretrained(model_id, vae=vae, torch_dtype=torch.bfloat16)\n`,
          `pipe.enable_model_cpu_offload()\n`,
          `pipe.vae.enable_tiling()\n\n`,
          `SCENES = json.loads(r'''${promptsPy}''')\n\n`,
          `neg = "blurry, static photo, low quality, text, watermark, distorted anatomy, worst quality"\n`,
          `for sc in SCENES:\n`,
          `    idx = sc["index"]\n`,
          `    out_mp4 = os.path.join(OUT_DIR, f"scene_{idx:02d}.mp4")\n`,
          `    if os.path.exists(out_mp4):\n`,
          `        print(f"Skipping existing {out_mp4}")\n`,
          `        continue\n`,
          `    print(f"Generating Scene {idx}/{len(SCENES)}: {sc['headline']}...")\n`,
          `    output = pipe(\n`,
          `        prompt=sc["prompt"],\n`,
          `        negative_prompt=neg,\n`,
          `        height=${height},\n`,
          `        width=${width},\n`,
          `        num_frames=81,\n`,
          `        guidance_scale=5.0,\n`,
          `        num_inference_steps=30,\n`,
          `    ).frames[0]\n`,
          `    export_to_video(output, out_mp4, fps=16)\n`,
          `    print("Saved:", out_mp4)\n`,
        ],
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: [
          `# 4. Zip & Download All Scene Clips for Mr Meerz Studio Stitcher\n`,
          `import shutil\n`,
          `zip_path = shutil.make_archive("/content/mr_meerz_colab_clips", "zip", OUT_DIR)\n`,
          `print("Archive ready:", zip_path)\n`,
          `try:\n`,
          `    from google.colab import files\n`,
          `    files.download(zip_path)\n`,
          `except Exception:\n`,
          `    print("Upload individual scene_XX.mp4 files from:", OUT_DIR)\n`,
        ],
      },
    ],
  };

  return JSON.stringify(notebook, null, 2);
}
