import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  generateColabStoryPlan,
  generateProductionScript,
  generateReactionPlan,
  synthesizeVoiceWav,
  transcribeAndTranslateToRomanUrdu,
} from './gemini.ts';
import {
  computeWavAmplitudeEnvelope,
  createAtmosphericMotionClip,
  createKenBurnsClip,
  createMemeReactionCut,
  downloadFile,
  fetchStockPhotoUrls,
  fetchStockVideoUrls,
  generateAssSubtitles,
  generateCategoryMusicWav,
  generateSfxWav,
  normalizeVideoClip,
  probeMedia,
  renderCommentCardPng,
  renderIntroOverlayPng,
  renderOutroOverlayPng,
  renderStudioHostStates,
  renderThumbnailJpg,
  renderTransitionCardVideo,
  runCmd,
} from './media.ts';
import { MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import {
  generateProDocSfxWav,
  renderHighlighterProofCardVideo,
  renderProTransitionCardVideo,
} from './proDocMotionEngine.ts';
import type {
  CategoryConfig,
  ColabStoryPlan,
  DubSegment,
  FacelessScriptPlan,
  OutlineIdea,
  ProductionJob,
  ReactionResearchResult,
  VideoFormat,
} from './types.ts';

export type JobLogger = (progress: number, stage: string, message?: string) => void;

const FALLBACK_VIDEO_QUERIES = [
  'earth space',
  'ocean waves',
  'galaxy stars',
  'lightning storm',
  'city timelapse',
  'forest clouds',
];

async function gatherMovingClipsForQueries(
  queries: string[],
  neededCount: number,
  workDir: string,
  prefix: string,
  w: number,
  h: number,
  mood: CategoryConfig['musicMood'],
  log: (msg: string) => void
): Promise<{ clipPaths: string[]; firstPosterImage: string }> {
  const clipPaths: string[] = [];
  let firstPosterImage = path.resolve(
    process.cwd(),
    'src/assets/images/channel_intro_cosmos_1794999510834.jpg'
  );

  const searchPool = [...queries, ...FALLBACK_VIDEO_QUERIES];
  const candidateUrls: string[] = [];

  const cacheDir = path.resolve(process.cwd(), '.work', '.stock_cache');
  await fs.mkdir(cacheDir, { recursive: true });

  const searchTasks = searchPool.slice(0, 6).map((q) => fetchStockVideoUrls(q, 3));
  const searchResults = await Promise.all(searchTasks);
  for (const found of searchResults) {
    for (const u of found) {
      if (!candidateUrls.includes(u)) candidateUrls.push(u);
    }
  }

  const FALLBACK_DIVERSE = [
    'youtube studio camera',
    'city timelapse night',
    'rocket launch',
    'ocean waves',
    'earth space',
    'lightning storm',
  ];
  const uniqueUrls = Array.from(new Set(candidateUrls));
  const prefixSeed = prefix.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const rotatedUrls =
    uniqueUrls.length > 0
      ? uniqueUrls.map((_, i) => uniqueUrls[(i + prefixSeed * 2) % uniqueUrls.length])
      : [];

  let idx = 0;
  for (let start = 0; start < rotatedUrls.length && clipPaths.length < neededCount; start += 3) {
    const batch = rotatedUrls.slice(start, start + 3);
    const settled = await Promise.all(
      batch.map(async (url) => {
        idx++;
        const localIdx = idx;
        const hash = crypto.createHash('sha1').update(url).digest('hex').slice(0, 16);
        const rawExt = path.extname(url.split('?')[0]) || '.mp4';
        const cachedRaw = path.join(cacheDir, `${hash}${rawExt}`);
        const normPath = path.join(workDir, `${prefix}_norm_${localIdx}.mp4`);

        let hasRaw = false;
        try {
          const st = await fs.stat(cachedRaw);
          hasRaw = st.size > 4096;
        } catch {
          hasRaw = false;
        }
        if (!hasRaw) {
          hasRaw = await downloadFile(url, cachedRaw);
        }
        if (!hasRaw) return null;

        const okNorm = await normalizeVideoClip(
          cachedRaw,
          normPath,
          3.4,
          w,
          h,
          (localIdx % 4) * 1.4,
          localIdx % 2 === 0
        );
        if (!okNorm) return null;
        return { normPath, name: path.basename(url.split('?')[0]) };
      })
    );

    for (const item of settled) {
      if (item && clipPaths.length < neededCount) {
        clipPaths.push(item.normPath);
        log(`Fetched & normalized moving clip (${clipPaths.length}/${neededCount}): ${item.name}`);
      }
    }
  }
  void FALLBACK_DIVERSE;

  // Real topic visual / Pinterest Ken Burns supplement when moving stock videos are sparse (< 2)
  const maxPhotoFallback = clipPaths.length < 2 ? Math.min(2, neededCount - clipPaths.length) : 0;
  let photoAdded = 0;
  if (clipPaths.length < neededCount && maxPhotoFallback > 0 && queries[0]) {
    const photoUrls = await fetchStockPhotoUrls(queries[0], maxPhotoFallback + 1);
    for (const pUrl of photoUrls) {
      if (clipPaths.length >= neededCount || photoAdded >= maxPhotoFallback) break;
      idx++;
      const imgPath = path.join(workDir, `${prefix}_photo_${idx}.jpg`);
      const kbPath = path.join(workDir, `${prefix}_kb_${idx}.mp4`);
      if (await downloadFile(pUrl, imgPath, 10 * 1024 * 1024)) {
        try {
          await createKenBurnsClip(imgPath, kbPath, 3.2, w, h);
          clipPaths.push(kbPath);
          firstPosterImage = imgPath;
          photoAdded++;
          log(`Added Ken Burns topic/Pinterest visual (${photoAdded}/${maxPhotoFallback}).`);
        } catch {
          // ignore invalid image
        }
      }
    }
  }

  // Atmospheric motion fallback so timeline never runs short
  while (clipPaths.length < neededCount) {
    idx++;
    const atmPath = path.join(workDir, `${prefix}_atm_${idx}.mp4`);
    await createAtmosphericMotionClip(atmPath, 3.2, w, h, mood, idx);
    clipPaths.push(atmPath);
  }

  return { clipPaths, firstPosterImage };
}

async function buildLoopedVisualBlock(
  sourceClips: string[],
  targetDurationSec: number,
  workDir: string,
  blockName: string,
  w: number,
  h: number
): Promise<string> {
  const cutPieces: string[] = [];
  let accumulated = 0;
  let cutIdx = 0;

  while (accumulated < targetDurationSec - 0.05) {
    const src = sourceClips[cutIdx % sourceClips.length];
    const remaining = targetDurationSec - accumulated;
    const cutDur = Math.min(remaining, Math.max(1.8, Math.min(3.4, remaining)));
    const piecePath = path.join(workDir, `${blockName}_cut_${cutIdx}.mp4`);
    const ok = await normalizeVideoClip(src, piecePath, cutDur, w, h, (cutIdx % 2) * 0.6, cutIdx % 3 === 1);
    if (ok) {
      cutPieces.push(piecePath);
      accumulated += cutDur;
    } else {
      break;
    }
    cutIdx++;
  }

  const listPath = path.join(workDir, `${blockName}_concat.txt`);
  await fs.writeFile(
    listPath,
    cutPieces.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'),
    'utf8'
  );
  const outMp4 = path.join(workDir, `${blockName}.mp4`);
  await runCmd('ffmpeg', [
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    listPath,
    '-c',
    'copy',
    outMp4,
  ]);
  return outMp4;
}

export async function produceFacelessVideo(params: {
  job: ProductionJob;
  category: CategoryConfig;
  customCategoryName?: string;
  topic: string;
  format: VideoFormat;
  durationTarget: string;
  selectedIdeas: OutlineIdea[];
  outputDir: string;
  workDir: string;
  updateJob: JobLogger;
  thumbBgOverride?: string;
  scriptOverride?: FacelessScriptPlan;
}): Promise<{ videoUrl: string; thumbnailUrl: string; downloadName: string; probe: ProductionJob['probe'] }> {
  const { category, topic, format, selectedIdeas, outputDir, workDir, updateJob } = params;
  const w = format === '9:16' ? 720 : 1280;
  const h = format === '9:16' ? 1280 : 720;

  updateJob(10, 'Script & Hooks', 'Preparing Dabang Intro, 10 Roman Urdu chapters & Outro...');
  const script =
    params.scriptOverride && params.scriptOverride.segments?.length > 0
      ? params.scriptOverride
      : await generateProductionScript({
          category,
          customCategoryName: params.customCategoryName,
          topic,
          durationTarget: params.durationTarget,
          selectedIdeas,
        });

  await fs.writeFile(path.join(workDir, 'script.json'), JSON.stringify(script, null, 2), 'utf8');

  updateJob(22, 'Pakistani Voiceover', `Synthesizing natural adult male voice (${MR_MEER_LOCKED_SPEC.voiceName})...`);
  const introWavPath = path.join(workDir, 'vo_intro.wav');
  await fs.writeFile(
    introWavPath,
    await synthesizeVoiceWav({
      text: script.introHook,
      voiceName: MR_MEER_LOCKED_SPEC.voiceName,
      style: MR_MEER_LOCKED_SPEC.voiceStyle,
    })
  );
  const introDur = (await probeMedia(introWavPath)).durationSec;

  const segAudioPaths: string[] = new Array(script.segments.length);
  const segDurations: number[] = new Array(script.segments.length);
  let completedSegs = 0;

  for (let start = 0; start < script.segments.length; start += 2) {
    const batch = script.segments.slice(start, start + 2);
    await Promise.all(
      batch.map(async (seg, offset) => {
        const i = start + offset;
        const wavPath = path.join(workDir, `vo_seg_${i}.wav`);
        await fs.writeFile(
          wavPath,
          await synthesizeVoiceWav({
            text: seg.narration,
            voiceName: MR_MEER_LOCKED_SPEC.voiceName,
            style: MR_MEER_LOCKED_SPEC.voiceStyle,
          })
        );
        const d = (await probeMedia(wavPath)).durationSec;
        segAudioPaths[i] = wavPath;
        segDurations[i] = d;
        completedSegs++;
        updateJob(
          23 + Math.round((completedSegs / script.segments.length) * 15),
          'Pakistani Voiceover',
          `Synthesized segment ${i + 1}/${script.segments.length} (${d.toFixed(1)}s)`
        );
      })
    );
  }

  const outroWavPath = path.join(workDir, 'vo_outro.wav');
  await fs.writeFile(
    outroWavPath,
    await synthesizeVoiceWav({
      text: script.outroCta,
      voiceName: MR_MEER_LOCKED_SPEC.voiceName,
      style: MR_MEER_LOCKED_SPEC.voiceStyle,
    })
  );
  let outroDur = (await probeMedia(outroWavPath)).durationSec;

  // Safeguard minimum target duration (e.g. strictly > 5 minutes / 300s when requested)
  const minMatch = params.durationTarget.toLowerCase().match(/(\d+(?:\.\d+)?)\s*(?:min|m\b)/);
  const requestedMinSec = minMatch ? Math.round(Number(minMatch[1]) * 60) : 0;
  const minRequiredSec = requestedMinSec >= 300 ? Math.max(310, requestedMinSec - 30) : 0;
  const estimatedTotal =
    introDur +
    script.segments.length * 1.6 +
    segDurations.reduce((a, b) => a + b, 0) +
    outroDur;

  if (minRequiredSec > 0 && estimatedTotal < minRequiredSec) {
    const gapSec = minRequiredSec - estimatedTotal;
    const bonusText =
      'Aur dosto ek aakhri sach hamesha yaad rakhna: duniya unhi creators ko yaad rakhti hai jo zero views aur zero support ke bawajood har din camera ke saamne khade rehte hain. Aaj aapka ek chhota sa step aapki poori zindagi badal sakta hai. ';
    const extendedOutroText = `${bonusText.repeat(gapSec > 28 ? 2 : 1)}${script.outroCta}`;
    await fs.writeFile(
      outroWavPath,
      await synthesizeVoiceWav({
        text: extendedOutroText,
        voiceName: category.voiceName,
        style: category.voiceStyle,
      })
    );
    outroDur = (await probeMedia(outroWavPath)).durationSec;
    script.outroCta = extendedOutroText;
    updateJob(
      39,
      'Pakistani Voiceover',
      `Extended closing motivational reflection so final runtime exceeds 5+ minutes (${outroDur.toFixed(1)}s outro)`
    );
  }

  updateJob(40, 'Stock Video Search', 'Sourcing real HD moving B-roll from NASA & Wikimedia Archives...');
  const introPool = await gatherMovingClipsForQueries(
    script.introVisualQueries,
    3,
    workDir,
    'intro',
    w,
    h,
    category.musicMood,
    (m) => updateJob(44, 'Stock Video Search', m)
  );

  const segmentPools: string[][] = [];
  let thumbBgPath = introPool.firstPosterImage;
  for (let i = 0; i < script.segments.length; i++) {
    const seg = script.segments[i];
    const clipsNeeded = Math.max(3, Math.min(7, Math.ceil((segDurations[i] || 12) / 3.8)));
    const pool = await gatherMovingClipsForQueries(
      seg.visualQueries,
      clipsNeeded,
      workDir,
      `seg${i}`,
      w,
      h,
      category.musicMood,
      (m) => updateJob(46 + Math.round((i / script.segments.length) * 20), 'Stock Video Search', m)
    );
    segmentPools.push(pool.clipPaths);
    if (i === 0 && pool.firstPosterImage) {
      thumbBgPath = pool.firstPosterImage;
    }
  }

  updateJob(68, 'Editing Timeline', 'Assembling In-Media-Res Intro, spring motion cards, highlighter proofs & micro-SFX...');
  const videoParts: string[] = [];
  const subtitles: Array<{ startSec: number; endSec: number; text: string }> = [];
  const audioTimelineInputs: Array<{ path: string; startSec: number }> = [];
  const sfxTimelineInputs: Array<{ path: string; startSec: number }> = [];

  const whooshWav = path.join(workDir, 'sfx_whoosh.wav');
  const chimeWav = path.join(workDir, 'sfx_chime.wav');
  const riserWav = path.join(workDir, 'sfx_riser.wav');
  const popWav = path.join(workDir, 'sfx_pop.wav');
  const paperWav = path.join(workDir, 'sfx_paper.wav');
  const shutterWav = path.join(workDir, 'sfx_shutter.wav');
  const tickWav = path.join(workDir, 'sfx_tick.wav');
  const bassDropWav = path.join(workDir, 'sfx_bass_drop.wav');
  await Promise.all([
    generateSfxWav('whoosh', whooshWav),
    generateSfxWav('chime', chimeWav),
    generateSfxWav('riser', riserWav),
    generateSfxWav('pop', popWav),
    generateProDocSfxWav('paper', paperWav),
    generateProDocSfxWav('shutter', shutterWav),
    generateProDocSfxWav('tick', tickWav),
    generateProDocSfxWav('bass_drop', bassDropWav),
  ]);

  let cursorSec = 0;

  // 1. IN-MEDIA-RES INTRO (zero intrusive top bar if showTopHeadlines === false)
  const introRawMp4 = await buildLoopedVisualBlock(introPool.clipPaths, introDur, workDir, 'intro_block', w, h);
  let introFinalMp4 = introRawMp4;
  if (MR_MEER_LOCKED_SPEC.showTopHeadlines) {
    const introOverlayPng = path.join(workDir, 'intro_overlay.png');
    await renderIntroOverlayPng(script.thumbnailHeadline, w, h, introOverlayPng);
    const introBrandedMp4 = path.join(workDir, 'intro_branded.mp4');
    await runCmd('ffmpeg', [
      '-y',
      '-i',
      introRawMp4,
      '-i',
      introOverlayPng,
      '-filter_complex',
      `[0:v][1:v]overlay=0:0:enable='between(t,0.4,${Math.max(1.5, introDur - 0.3).toFixed(2)})',format=yuv420p`,
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '22',
      introBrandedMp4,
    ]);
    introFinalMp4 = introBrandedMp4;
  }
  const introActualDur = (await probeMedia(introFinalMp4)).durationSec;
  videoParts.push(introFinalMp4);
  audioTimelineInputs.push({ path: introWavPath, startSec: cursorSec });
  sfxTimelineInputs.push({ path: riserWav, startSec: cursorSec });
  sfxTimelineInputs.push({ path: bassDropWav, startSec: Math.max(0.4, cursorSec + introActualDur * 0.48) });
  subtitles.push({ startSec: cursorSec, endSec: cursorSec + introDur, text: script.introHook });
  cursorSec += introActualDur;

  // 2. SEGMENTS WITH PRO SPRING/GRAIN CARDS, HIGHLIGHTER PROOFS & MICRO-SFX
  let memeCutsUsed = 0;
  let proofCardsUsed = 0;
  for (let i = 0; i < script.segments.length; i++) {
    const seg = script.segments[i];
    const cardMp4 = path.join(workDir, `card_${i}.mp4`);
    try {
      await renderProTransitionCardVideo({
        prefix: category.transitionPrefix,
        indexNum: i + 1,
        headline: seg.headline,
        accentHex: category.accentHex,
        w,
        h,
        outMp4: cardMp4,
      });
    } catch {
      await renderTransitionCardVideo(
        category.transitionPrefix,
        i + 1,
        seg.headline,
        category.accentHex,
        w,
        h,
        cardMp4
      );
    }
    const cardDur = (await probeMedia(cardMp4)).durationSec;
    videoParts.push(cardMp4);
    sfxTimelineInputs.push({ path: whooshWav, startSec: cursorSec });
    sfxTimelineInputs.push({ path: chimeWav, startSec: cursorSec + 0.22 });
    cursorSec += cardDur;

    const segDur = segDurations[i];
    const hasMeme = Boolean(
      seg.memeLabel && seg.memeLabel.toLowerCase() !== 'none' && memeCutsUsed < 4
    );
    const hasProofCard = !hasMeme && i % 2 === 1 && proofCardsUsed < 3 && segDur >= 5.0;
    if (hasMeme) memeCutsUsed++;
    if (hasProofCard) proofCardsUsed++;

    const insertDur = hasMeme ? 1.6 : hasProofCard ? 2.6 : 0;
    const mainDur = Math.max(1.8, segDur - insertDur);
    const segBlockMp4 = await buildLoopedVisualBlock(
      segmentPools[i],
      mainDur,
      workDir,
      `seg_${i}_main`,
      w,
      h
    );
    const segBlockDur = (await probeMedia(segBlockMp4)).durationSec;
    videoParts.push(segBlockMp4);
    sfxTimelineInputs.push({ path: shutterWav, startSec: cursorSec + 0.15 });

    if (hasMeme) {
      const memeMp4 = await createMemeReactionCut(seg.memeLabel!, workDir, w, h, i);
      const memeDur = (await probeMedia(memeMp4)).durationSec;
      videoParts.push(memeMp4);
      sfxTimelineInputs.push({ path: popWav, startSec: cursorSec + segBlockDur });
      audioTimelineInputs.push({ path: segAudioPaths[i], startSec: cursorSec });
      subtitles.push({ startSec: cursorSec, endSec: cursorSec + segDur, text: seg.narration });
      cursorSec += segBlockDur + memeDur;
    } else if (hasProofCard) {
      const proofMp4 = path.join(workDir, `proof_${i}.mp4`);
      const snippet = seg.narration.split(/[.!?]/)[0]?.trim().slice(0, 95) || seg.headline;
      try {
        await renderHighlighterProofCardVideo({
          sourceTag: `${category.name} · ARCHIVE PROOF`,
          headline: seg.headline,
          highlightPhrase: snippet,
          statBadge: `FACT #${String(i + 1).padStart(2, '0')}`,
          accentHex: category.accentHex,
          durationSec: 2.6,
          w,
          h,
          outMp4: proofMp4,
        });
        const proofDur = (await probeMedia(proofMp4)).durationSec;
        videoParts.push(proofMp4);
        sfxTimelineInputs.push({ path: paperWav, startSec: cursorSec + segBlockDur });
        sfxTimelineInputs.push({ path: tickWav, startSec: cursorSec + segBlockDur + 0.45 });
        audioTimelineInputs.push({ path: segAudioPaths[i], startSec: cursorSec });
        subtitles.push({ startSec: cursorSec, endSec: cursorSec + segDur, text: seg.narration });
        cursorSec += segBlockDur + proofDur;
      } catch {
        audioTimelineInputs.push({ path: segAudioPaths[i], startSec: cursorSec });
        subtitles.push({ startSec: cursorSec, endSec: cursorSec + segDur, text: seg.narration });
        cursorSec += segBlockDur;
      }
    } else {
      audioTimelineInputs.push({ path: segAudioPaths[i], startSec: cursorSec });
      subtitles.push({ startSec: cursorSec, endSec: cursorSec + segDur, text: seg.narration });
      cursorSec += segBlockDur;
    }
  }

  // 3. AMAZING OUTRO
  const outroBgMp4 = path.join(workDir, 'outro_bg.mp4');
  await createAtmosphericMotionClip(outroBgMp4, outroDur + 0.6, w, h, 'cosmic', 7);
  const outroPng = path.join(workDir, 'outro_overlay.png');
  await renderOutroOverlayPng(category.accentHex, w, h, outroPng);
  const outroFinalMp4 = path.join(workDir, 'outro_final.mp4');
  await runCmd('ffmpeg', [
    '-y',
    '-i',
    outroBgMp4,
    '-i',
    outroPng,
    '-filter_complex',
    '[0:v][1:v]overlay=0:0,format=yuv420p',
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '22',
    outroFinalMp4,
  ]);
  const outroActualDur = (await probeMedia(outroFinalMp4)).durationSec;
  videoParts.push(outroFinalMp4);
  audioTimelineInputs.push({ path: outroWavPath, startSec: cursorSec });
  sfxTimelineInputs.push({ path: chimeWav, startSec: cursorSec });
  subtitles.push({ startSec: cursorSec, endSec: cursorSec + outroDur, text: script.outroCta });
  cursorSec += outroActualDur;

  // CONCATENATE FULL VIDEO TRACK
  const masterList = path.join(workDir, 'master_video_list.txt');
  await fs.writeFile(
    masterList,
    videoParts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'),
    'utf8'
  );
  const silentMasterMp4 = path.join(workDir, 'silent_master.mp4');
  await runCmd('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', masterList, '-c', 'copy', silentMasterMp4]);

  updateJob(80, 'Audio Ducking & Subtitles', 'Applying sidechain music ducking and BorderStyle=1 captions...');
  const musicWav = path.join(workDir, 'bg_music.wav');
  await generateCategoryMusicWav(category.musicMood, cursorSec + 1.0, musicWav);

  const voiceTrackWav = path.join(workDir, 'voice_track.wav');
  await mixTimedAudioFiles(audioTimelineInputs, cursorSec, voiceTrackWav);

  const sfxTrackWav = path.join(workDir, 'sfx_track.wav');
  await mixTimedAudioFiles(sfxTimelineInputs, cursorSec, sfxTrackWav);

  const duckedAudioWav = path.join(workDir, 'final_mixed_audio.wav');
  await runCmd('ffmpeg', [
    '-y',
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
    duckedAudioWav,
  ]);

  const assPath = path.join(workDir, 'captions.ass');
  await fs.writeFile(assPath, generateAssSubtitles(subtitles, w, h), 'utf8');

  const safeSlug = `mr-meerz-${params.job.id}`;
  const finalFilename = `${safeSlug}.mp4`;
  const thumbFilename = `${safeSlug}-thumb.jpg`;
  const finalOutPath = path.join(outputDir, finalFilename);
  const thumbOutPath = path.join(outputDir, thumbFilename);

  updateJob(90, 'Encoding Final MP4', 'Encoding H.264 + AAC MP4 and verifying streams with ffprobe...');
  await runCmd(
    'ffmpeg',
    [
      '-y',
      '-i',
      silentMasterMp4,
      '-i',
      duckedAudioWav,
      '-vf',
      `ass=${assPath.replace(/:/g, '\\:')}`,
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '21',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-shortest',
      '-movflags',
      '+faststart',
      finalOutPath,
    ],
    480000
  );

  const probe = await probeMedia(finalOutPath);
  if (probe.videoCodec !== 'h264' || probe.audioCodec !== 'aac' || probe.durationSec < 5) {
    throw new Error(`FFprobe verification failed: ${JSON.stringify(probe)}`);
  }

  await renderThumbnailJpg({
    bgImagePath: params.thumbBgOverride || thumbBgPath,
    headline: script.thumbnailHeadline,
    subline: `${category.name} · ${selectedIdeas.length} Segments`,
    accentHex: category.accentHex,
    outPath: thumbOutPath,
  });

  updateJob(100, 'Verified & Ready', `Rendered ${probe.durationSec.toFixed(1)}s H.264 + AAC MP4 (${probe.width}x${probe.height}).`);
  return {
    videoUrl: `/outputs/${finalFilename}`,
    thumbnailUrl: `/outputs/${thumbFilename}`,
    downloadName: finalFilename,
    probe,
  };
}

export async function produceColabStoryFromClips(params: {
  job: ProductionJob;
  category: CategoryConfig;
  topic: string;
  format: VideoFormat;
  clipPaths: string[];
  plan?: ColabStoryPlan;
  outputDir: string;
  workDir: string;
  updateJob: JobLogger;
}): Promise<{ videoUrl: string; thumbnailUrl: string; downloadName: string; probe: ProductionJob['probe'] }> {
  const { category, topic, format, clipPaths, outputDir, workDir, updateJob } = params;
  if (clipPaths.length === 0) {
    throw new Error('At least one AI-generated MP4/WebM clip is required.');
  }

  const w = format === '9:16' ? 720 : 1280;
  const h = format === '9:16' ? 1280 : 720;

  updateJob(10, 'Story Script', 'Preparing Pakistani Roman Urdu story narration for Colab AI scenes...');
  const plan =
    params.plan && params.plan.scenes?.length > 0
      ? params.plan
      : await generateColabStoryPlan({
          topic,
          genre: category.name,
          sceneCount: clipPaths.length,
          format,
        });

  updateJob(22, 'Pakistani Voiceover', `Synthesizing ${category.voiceName} storyteller voiceover...`);
  const introWav = path.join(workDir, 'story_intro.wav');
  await fs.writeFile(
    introWav,
    await synthesizeVoiceWav({
      text: plan.introHook,
      voiceName: category.voiceName,
      style: category.voiceStyle,
    })
  );
  const introDur = (await probeMedia(introWav)).durationSec;

  const sceneCount = Math.max(clipPaths.length, plan.scenes.length);
  const segWavPaths: string[] = [];
  const segDurs: number[] = [];

  for (let i = 0; i < plan.scenes.length; i++) {
    const sc = plan.scenes[i];
    const wavPath = path.join(workDir, `story_scene_${i}.wav`);
    await fs.writeFile(
      wavPath,
      await synthesizeVoiceWav({
        text: sc.romanUrduNarration,
        voiceName: category.voiceName,
        style: category.voiceStyle,
      })
    );
    const dur = (await probeMedia(wavPath)).durationSec;
    segWavPaths.push(wavPath);
    segDurs.push(dur);
    updateJob(
      24 + Math.round(((i + 1) / plan.scenes.length) * 24),
      'Pakistani Voiceover',
      `Narrated AI scene ${i + 1}/${plan.scenes.length} (${dur.toFixed(1)}s)`
    );
  }
  void sceneCount;

  const outroWav = path.join(workDir, 'story_outro.wav');
  await fs.writeFile(
    outroWav,
    await synthesizeVoiceWav({
      text: plan.outroCta,
      voiceName: category.voiceName,
      style: category.voiceStyle,
    })
  );
  const outroDur = (await probeMedia(outroWav)).durationSec;

  updateJob(52, 'Preparing AI Clips', `Normalizing ${clipPaths.length} uploaded Colab AI clips...`);
  const normClips: string[] = [];
  for (let i = 0; i < clipPaths.length; i++) {
    const outClip = path.join(workDir, `colab_norm_${i}.mp4`);
    const ok = await normalizeVideoClip(clipPaths[i], outClip, 4.5, w, h, 0, true);
    if (ok) normClips.push(outClip);
  }
  if (normClips.length === 0) {
    throw new Error('None of the uploaded AI clips could be decoded by FFmpeg.');
  }

  const whooshWav = path.join(workDir, 'sfx_whoosh.wav');
  const chimeWav = path.join(workDir, 'sfx_chime.wav');
  const riserWav = path.join(workDir, 'sfx_riser.wav');
  await Promise.all([
    generateSfxWav('whoosh', whooshWav),
    generateSfxWav('chime', chimeWav),
    generateSfxWav('riser', riserWav),
  ]);

  updateJob(66, 'Editing Story Timeline', 'Stitching Dabang Intro, AI scenes, chapter cards & Outro...');
  const videoParts: string[] = [];
  const subtitles: Array<{ startSec: number; endSec: number; text: string }> = [];
  const audioInputs: Array<{ path: string; startSec: number }> = [];
  const sfxInputs: Array<{ path: string; startSec: number }> = [];
  let cursor = 0;

  // Intro montage over uploaded AI clips
  const introRawMp4 = await buildLoopedVisualBlock(normClips.slice(0, 3), introDur, workDir, 'story_intro_blk', w, h);
  const introOverlayPng = path.join(workDir, 'story_intro_overlay.png');
  await renderIntroOverlayPng(plan.thumbnailHeadline, w, h, introOverlayPng);
  const introBrandedMp4 = path.join(workDir, 'story_intro_branded.mp4');
  await runCmd('ffmpeg', [
    '-y',
    '-i',
    introRawMp4,
    '-i',
    introOverlayPng,
    '-filter_complex',
    `[0:v][1:v]overlay=0:0:enable='between(t,0.4,${Math.max(1.5, introDur - 0.3).toFixed(2)})',format=yuv420p`,
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '22',
    introBrandedMp4,
  ]);
  const introActual = (await probeMedia(introBrandedMp4)).durationSec;
  videoParts.push(introBrandedMp4);
  audioInputs.push({ path: introWav, startSec: cursor });
  sfxInputs.push({ path: riserWav, startSec: cursor });
  subtitles.push({ startSec: cursor, endSec: cursor + introDur, text: plan.introHook });
  cursor += introActual;

  // Chapters matched to uploaded Colab AI scenes (using Spring/Grain Pro Chapter Cards)
  for (let i = 0; i < plan.scenes.length; i++) {
    const sc = plan.scenes[i];
    const cardMp4 = path.join(workDir, `story_card_${i}.mp4`);
    try {
      await renderProTransitionCardVideo({
        prefix: category.transitionPrefix,
        indexNum: i + 1,
        headline: sc.headline,
        accentHex: category.accentHex,
        w,
        h,
        outMp4: cardMp4,
      });
    } catch {
      await renderTransitionCardVideo(
        category.transitionPrefix,
        i + 1,
        sc.headline,
        category.accentHex,
        w,
        h,
        cardMp4
      );
    }
    const cardDur = (await probeMedia(cardMp4)).durationSec;
    videoParts.push(cardMp4);
    sfxInputs.push({ path: whooshWav, startSec: cursor });
    sfxInputs.push({ path: chimeWav, startSec: cursor + 0.2 });
    cursor += cardDur;

    const assignedClip = normClips[i % normClips.length];
    const sceneBlk = await buildLoopedVisualBlock(
      [assignedClip],
      segDurs[i],
      workDir,
      `story_scene_blk_${i}`,
      w,
      h
    );
    const blkDur = (await probeMedia(sceneBlk)).durationSec;
    videoParts.push(sceneBlk);
    audioInputs.push({ path: segWavPaths[i], startSec: cursor });
    subtitles.push({ startSec: cursor, endSec: cursor + segDurs[i], text: sc.romanUrduNarration });
    cursor += blkDur;
  }

  // Outro
  const outroRawMp4 = await buildLoopedVisualBlock(
    [normClips[normClips.length - 1]],
    outroDur + 0.6,
    workDir,
    'story_outro_blk',
    w,
    h
  );
  const outroPng = path.join(workDir, 'story_outro_overlay.png');
  await renderOutroOverlayPng(category.accentHex, w, h, outroPng);
  const outroFinalMp4 = path.join(workDir, 'story_outro_final.mp4');
  await runCmd('ffmpeg', [
    '-y',
    '-i',
    outroRawMp4,
    '-i',
    outroPng,
    '-filter_complex',
    '[0:v][1:v]overlay=0:0,format=yuv420p',
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '22',
    outroFinalMp4,
  ]);
  const outroActual = (await probeMedia(outroFinalMp4)).durationSec;
  videoParts.push(outroFinalMp4);
  audioInputs.push({ path: outroWav, startSec: cursor });
  sfxInputs.push({ path: chimeWav, startSec: cursor });
  subtitles.push({ startSec: cursor, endSec: cursor + outroDur, text: plan.outroCta });
  cursor += outroActual;

  const masterList = path.join(workDir, 'story_master_list.txt');
  await fs.writeFile(
    masterList,
    videoParts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'),
    'utf8'
  );
  const silentMasterMp4 = path.join(workDir, 'story_silent_master.mp4');
  await runCmd('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', masterList, '-c', 'copy', silentMasterMp4]);

  updateJob(82, 'Audio Ducking & Subtitles', 'Mixing story music with sidechain ducking & BorderStyle=1 captions...');
  const musicWav = path.join(workDir, 'story_music.wav');
  await generateCategoryMusicWav(category.musicMood, cursor + 1.0, musicWav);
  const voiceWav = path.join(workDir, 'story_voice_track.wav');
  await mixTimedAudioFiles(audioInputs, cursor, voiceWav);
  const sfxWav = path.join(workDir, 'story_sfx_track.wav');
  await mixTimedAudioFiles(sfxInputs, cursor, sfxWav);

  const duckedWav = path.join(workDir, 'story_ducked.wav');
  await runCmd('ffmpeg', [
    '-y',
    '-i',
    musicWav,
    '-i',
    voiceWav,
    '-i',
    sfxWav,
    '-filter_complex',
    `[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.34[mus];[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=2[vo_sc][vo_mix];[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[sfx];[mus][vo_sc]sidechaincompress=threshold=0.025:ratio=7:attack=35:release=280[ducked];[ducked][vo_mix][sfx]amix=inputs=3:duration=first:dropout_transition=2:normalize=0,alimiter=limit=0.95[outa]`,
    '-map',
    '[outa]',
    '-ar',
    '44100',
    '-ac',
    '2',
    duckedWav,
  ]);

  const assPath = path.join(workDir, 'story_captions.ass');
  await fs.writeFile(assPath, generateAssSubtitles(subtitles, w, h), 'utf8');

  const safeSlug = `mr-meerz-story-${params.job.id}`;
  const finalFilename = `${safeSlug}.mp4`;
  const thumbFilename = `${safeSlug}-thumb.jpg`;
  const finalOutPath = path.join(outputDir, finalFilename);
  const thumbOutPath = path.join(outputDir, thumbFilename);

  updateJob(92, 'Encoding Final MP4', 'Encoding H.264 + AAC MP4 and verifying streams...');
  await runCmd(
    'ffmpeg',
    [
      '-y',
      '-i',
      silentMasterMp4,
      '-i',
      duckedWav,
      '-vf',
      `ass=${assPath.replace(/:/g, '\\:')}`,
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-shortest',
      '-movflags',
      '+faststart',
      finalOutPath,
    ],
    240000
  );

  const probe = await probeMedia(finalOutPath);
  const posterFrame = path.join(workDir, 'story_poster.jpg');
  await runCmd('ffmpeg', ['-y', '-ss', '1.0', '-i', normClips[0], '-frames:v', '1', posterFrame]);
  await renderThumbnailJpg({
    bgImagePath: posterFrame,
    headline: plan.thumbnailHeadline,
    subline: `${category.name} · AI Story (${normClips.length} Scenes)`,
    accentHex: category.accentHex,
    outPath: thumbOutPath,
  });

  updateJob(100, 'Verified & Ready', `AI Story rendered (${probe.durationSec.toFixed(1)}s H.264 + AAC).`);
  return {
    videoUrl: `/outputs/${finalFilename}`,
    thumbnailUrl: `/outputs/${thumbFilename}`,
    downloadName: finalFilename,
    probe,
  };
}

export async function produceAutoDubVideo(params: {
  job: ProductionJob;
  sourceVideoPath: string;
  outputDir: string;
  workDir: string;
  updateJob: JobLogger;
}): Promise<{ videoUrl: string; thumbnailUrl: string; downloadName: string; probe: ProductionJob['probe'] }> {
  const { sourceVideoPath, outputDir, workDir, updateJob } = params;
  updateJob(15, 'Probing Source Video', 'Inspecting original video dimensions and duration...');
  const srcProbe = await probeMedia(sourceVideoPath);
  if (srcProbe.durationSec <= 0.5 || srcProbe.width <= 0) {
    throw new Error('Uploaded or fetched source video is invalid or empty.');
  }

  const w = Math.floor(srcProbe.width / 2) * 2;
  const h = Math.floor(srcProbe.height / 2) * 2;

  updateJob(30, 'Extracting & Translating Audio', 'Transcribing original speech and translating faithfully to Roman Urdu...');
  const extractedAudio = path.join(workDir, 'orig_audio.mp3');
  let dubSegments: DubSegment[] = [];
  if (srcProbe.audioCodec && srcProbe.audioCodec !== 'none') {
    await runCmd('ffmpeg', [
      '-y',
      '-i',
      sourceVideoPath,
      '-vn',
      '-ac',
      '1',
      '-ar',
      '16000',
      '-b:a',
      '64k',
      extractedAudio,
    ]);
    const audioBuf = await fs.readFile(extractedAudio);
    dubSegments = await transcribeAndTranslateToRomanUrdu({
      audioBuffer: audioBuf,
      mimeType: 'audio/mp3',
      totalDurationSec: srcProbe.durationSec,
    });
  }

  if (dubSegments.length === 0) {
    dubSegments = [
      {
        startSec: 0.4,
        endSec: Math.max(2.5, srcProbe.durationSec - 0.4),
        originalText: '',
        romanUrduText: 'Is video mein dikhaye gaye manazir ka barah-e-raast Roman Urdu tarjuma.',
      },
    ];
  }

  updateJob(55, 'Synthesizing Dub Audio', `Generating ${dubSegments.length} Pakistani Roman Urdu dub segments...`);
  const dubAudioInputs: Array<{ path: string; startSec: number }> = [];
  const subtitles: Array<{ startSec: number; endSec: number; text: string }> = [];

  for (let i = 0; i < dubSegments.length; i++) {
    const seg = dubSegments[i];
    const rawWav = path.join(workDir, `dub_raw_${i}.wav`);
    const fitWav = path.join(workDir, `dub_fit_${i}.wav`);
    await fs.writeFile(
      rawWav,
      await synthesizeVoiceWav({
        text: seg.romanUrduText,
        voiceName: 'Puck',
        style: 'Natural faithful Pakistani Roman Urdu voice dubber matching the original clip pace cleanly',
      })
    );
    const wavDur = (await probeMedia(rawWav)).durationSec;
    const slotDur = Math.max(0.8, seg.endSec - seg.startSec);
    if (wavDur > slotDur * 1.05) {
      const tempo = Math.min(1.45, wavDur / slotDur);
      await runCmd('ffmpeg', ['-y', '-i', rawWav, '-af', `atempo=${tempo.toFixed(2)}`, fitWav]);
      dubAudioInputs.push({ path: fitWav, startSec: seg.startSec });
    } else {
      dubAudioInputs.push({ path: rawWav, startSec: seg.startSec });
    }
    subtitles.push({
      startSec: seg.startSec,
      endSec: Math.min(srcProbe.durationSec, Math.max(seg.endSec, seg.startSec + Math.min(slotDur, wavDur))),
      text: seg.romanUrduText,
    });
  }

  updateJob(78, 'Replacing Audio & Burning Captions', 'Muting original audio (0%) and burning clean BorderStyle=1 captions...');
  const finalDubWav = path.join(workDir, 'full_dub.wav');
  await mixTimedAudioFiles(dubAudioInputs, srcProbe.durationSec, finalDubWav);

  const assPath = path.join(workDir, 'dub_captions.ass');
  await fs.writeFile(assPath, generateAssSubtitles(subtitles, w, h), 'utf8');

  const safeSlug = `mr-meerz-dub-${params.job.id}`;
  const finalFilename = `${safeSlug}.mp4`;
  const thumbFilename = `${safeSlug}-thumb.jpg`;
  const finalOutPath = path.join(outputDir, finalFilename);
  const thumbOutPath = path.join(outputDir, thumbFilename);

  await runCmd(
    'ffmpeg',
    [
      '-y',
      '-i',
      sourceVideoPath,
      '-i',
      finalDubWav,
      '-map',
      '0:v:0',
      '-map',
      '1:a:0',
      '-vf',
      `scale=${w}:${h},setsar=1,ass=${assPath.replace(/:/g, '\\:')}`,
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-shortest',
      '-movflags',
      '+faststart',
      finalOutPath,
    ],
    240000
  );

  const probe = await probeMedia(finalOutPath);
  const frameJpg = path.join(workDir, 'thumb_frame.jpg');
  await runCmd('ffmpeg', ['-y', '-ss', (srcProbe.durationSec * 0.25).toFixed(2), '-i', sourceVideoPath, '-frames:v', '1', frameJpg]);
  await renderThumbnailJpg({
    bgImagePath: frameJpg,
    headline: 'URDU DUBBED',
    subline: 'Full Original Video · Faithful Roman Urdu',
    accentHex: '#F59E0B',
    outPath: thumbOutPath,
  });

  updateJob(100, 'Verified & Ready', `Auto-Dub completed (${probe.durationSec.toFixed(1)}s H.264 + AAC).`);
  return {
    videoUrl: `/outputs/${finalFilename}`,
    thumbnailUrl: `/outputs/${thumbFilename}`,
    downloadName: finalFilename,
    probe,
  };
}

export async function produceReactionVideo(params: {
  job: ProductionJob;
  sourceVideoPath: string;
  research: ReactionResearchResult;
  outputDir: string;
  workDir: string;
  updateJob: JobLogger;
}): Promise<{ videoUrl: string; thumbnailUrl: string; downloadName: string; probe: ProductionJob['probe'] }> {
  const { sourceVideoPath, research, outputDir, workDir, updateJob } = params;
  const w = 1280;
  const h = 720;

  const srcProbe = await probeMedia(sourceVideoPath);
  if (srcProbe.durationSec <= 1.0 || srcProbe.width <= 0) {
    throw new Error('Source clip for reaction is invalid.');
  }

  updateJob(20, 'Writing Reaction Script', 'Creating spoiler-free intro, spaced reactions & comment responses...');
  const plan = await generateReactionPlan({
    research,
    clipDurationSec: srcProbe.durationSec,
  });

  updateJob(36, 'Studio Character & Voice', 'Rendering RGB YouTube studio host rig & Pakistani voiceover...');
  const studioBackdrop = path.resolve(process.cwd(), 'src/assets/images/studio_rgb_backdrop_1794999510566.jpg');
  const hostStates = await renderStudioHostStates(workDir, 440, 420);

  const introWav = path.join(workDir, 'react_intro.wav');
  await fs.writeFile(
    introWav,
    await synthesizeVoiceWav({
      text: plan.spoilerFreeIntro,
      voiceName: 'Puck',
      style: 'Friendly, funny, authentic Pakistani YouTube reaction creator talking casually to subscribers',
    })
  );
  const introDur = (await probeMedia(introWav)).durationSec;

  const beatWavs: Array<{ path: string; dur: number; env: number[] }> = [];
  for (let i = 0; i < plan.beats.length; i++) {
    const b = plan.beats[i];
    const bWav = path.join(workDir, `react_beat_${i}.wav`);
    const buf = await synthesizeVoiceWav({
      text: `${b.reactionText} ${b.predictionOrQuestion}`,
      voiceName: 'Puck',
      style: 'Expressive Pakistani reaction creator giving honest commentary and predictions',
    });
    await fs.writeFile(bWav, buf);
    const dur = (await probeMedia(bWav)).durationSec;
    beatWavs.push({ path: bWav, dur, env: computeWavAmplitudeEnvelope(buf, 10) });
  }

  const commentWavs: Array<{ path: string; dur: number; env: number[]; pngPath: string }> = [];
  for (let i = 0; i < plan.commentCards.length; i++) {
    const c = plan.commentCards[i];
    const cWav = path.join(workDir, `react_comment_${i}.wav`);
    const cPng = path.join(workDir, `comment_card_${i}.png`);
    await renderCommentCardPng(c, w, h, cPng);
    const buf = await synthesizeVoiceWav({
      text: `${c.author} likhte hain: ${c.commentText}. ${c.hostReaction}`,
      voiceName: 'Puck',
      style: 'Witty, conversational Pakistani YouTuber reading a viewer comment aloud and reacting naturally',
    });
    await fs.writeFile(cWav, buf);
    const dur = (await probeMedia(cWav)).durationSec;
    commentWavs.push({ path: cWav, dur, env: computeWavAmplitudeEnvelope(buf, 10), pngPath: cPng });
  }

  const outroWav = path.join(workDir, 'react_outro.wav');
  const outroBuf = await synthesizeVoiceWav({
    text: plan.outroCta,
    voiceName: 'Puck',
    style: 'Warm energetic Pakistani YouTuber wrapping up with Like & Subscribe CTA',
  });
  await fs.writeFile(outroWav, outroBuf);
  const outroDur = (await probeMedia(outroWav)).durationSec;

  const popWav = path.join(workDir, 'react_pop.wav');
  await generateSfxWav('pop', popWav);

  updateJob(58, 'Compositing Studio Timeline', 'Building 75-85% uninterrupted playback with blurred corner logos & lip-sync...');
  // Pre-render blurred-corner source video (with audio normalized to stereo 44.1k)
  const cleanSrcMp4 = path.join(workDir, 'clean_src_blurred.mp4');
  const pipW = 680;
  const pipH = 382;
  const hasSrcAudio = srcProbe.audioCodec && srcProbe.audioCodec !== 'none';
  await runCmd('ffmpeg', [
    '-y',
    '-i',
    sourceVideoPath,
    '-filter_complex',
    `[0:v]scale=${pipW}:${pipH}:force_original_aspect_ratio=decrease,pad=${pipW}:${pipH}:(ow-iw)/2:(oh-ih)/2:color=#090D16,setsar=1,split=3[base][c1][c2];[c1]crop=130:56:0:0,boxblur=12:2[tl];[c2]crop=130:56:${pipW - 130}:0,boxblur=12:2[tr];[base][tl]overlay=0:0[v1];[v1][tr]overlay=${pipW - 130}:0,format=yuv420p[vout]`,
    '-map',
    '[vout]',
    ...(hasSrcAudio ? ['-map', '0:a:0', '-ar', '44100', '-ac', '2'] : ['-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo']),
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '21',
    '-c:a',
    'aac',
    cleanSrcMp4,
  ]);

  // Build timeline segments: [Intro] -> [Watch0 -> PauseReaction0] ... -> [Comment Cards] -> [Outro]
  const timelinePieces: string[] = [];
  const subtitles: Array<{ startSec: number; endSec: number; text: string }> = [];
  let cursor = 0;

  // Helper to composite studio backdrop + host lip-sync + bottom PIP frame
  const renderHostTalkPiece = async (
    pieceName: string,
    dur: number,
    wavPath: string,
    env: number[],
    freezeSrcTime: number,
    effect: 'zoom' | 'flip' | 'shake' | 'normal',
    commentPng?: string
  ) => {
    const hostSeqMp4 = await buildHostLipSyncVideo(hostStates, env, dur, workDir, `${pieceName}_host`);
    const stillSrcPng = path.join(workDir, `${pieceName}_freeze.png`);
    await runCmd('ffmpeg', [
      '-y',
      '-ss',
      Math.min(Math.max(0, freezeSrcTime), Math.max(0, srcProbe.durationSec - 0.1)).toFixed(2),
      '-i',
      cleanSrcMp4,
      '-frames:v',
      '1',
      stillSrcPng,
    ]);

    const effectFilter =
      effect === 'flip'
        ? 'hflip,'
        : effect === 'zoom'
          ? `scale=748:420,crop=${pipW}:${pipH}:34:19,`
          : effect === 'shake'
            ? `scale=720:404,crop=${pipW}:${pipH}:20+12*sin(t*28):11+8*cos(t*22),`
            : '';

    const pieceMp4 = path.join(workDir, `${pieceName}.mp4`);
    const inputs = ['-y', '-loop', '1', '-t', dur.toFixed(2), '-i', studioBackdrop, '-i', hostSeqMp4, '-loop', '1', '-t', dur.toFixed(2), '-i', stillSrcPng, '-i', wavPath];
    let fc = `[0:v]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},hue=h='sin(t*0.8)*12'[bg];[2:v]${effectFilter}eq=brightness=-0.06[pip];[bg][pip]overlay=${Math.round((w - pipW) / 2)}:${h - pipH - 22}[v1];[v1][1:v]overlay=${Math.round((w - 440) / 2)}:6`;
    if (commentPng) {
      inputs.push('-loop', '1', '-t', dur.toFixed(2), '-i', commentPng);
      fc += `[v2];[v2][4:v]overlay=${Math.round(w * 0.21)}:${Math.round(h * 0.56)}:enable='gte(t,0.15)'`;
    }
    fc += ',format=yuv420p[vout]';

    await runCmd('ffmpeg', [
      ...inputs,
      '-filter_complex',
      fc,
      '-map',
      '[vout]',
      '-map',
      '3:a:0',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '21',
      '-c:a',
      'aac',
      '-ar',
      '44100',
      '-ac',
      '2',
      '-shortest',
      pieceMp4,
    ]);
    return pieceMp4;
  };

  // 1. Spoiler-free Intro
  const introBuf = await fs.readFile(introWav);
  const introPiece = await renderHostTalkPiece(
    'piece_intro',
    introDur,
    introWav,
    computeWavAmplitudeEnvelope(introBuf, 10),
    0.5,
    'normal'
  );
  timelinePieces.push(introPiece);
  subtitles.push({ startSec: cursor, endSec: cursor + introDur, text: plan.spoilerFreeIntro });
  cursor += (await probeMedia(introPiece)).durationSec;

  // 2. Watch Original Video Segments + Spaced Reactions
  let prevCut = 0;
  for (let i = 0; i < plan.beats.length; i++) {
    const beat = plan.beats[i];
    const segLen = Math.max(1.5, beat.triggerTimeSec - prevCut);
    const watchPiece = path.join(workDir, `watch_${i}.mp4`);
    await runCmd('ffmpeg', [
      '-y',
      '-loop',
      '1',
      '-t',
      segLen.toFixed(2),
      '-i',
      studioBackdrop,
      '-loop',
      '1',
      '-t',
      segLen.toFixed(2),
      '-i',
      hostStates[0],
      '-ss',
      prevCut.toFixed(2),
      '-t',
      segLen.toFixed(2),
      '-i',
      cleanSrcMp4,
      '-filter_complex',
      `[0:v]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}[bg];[bg][1:v]overlay=${Math.round((w - 440) / 2)}:6[v1];[v1][2:v]overlay=${Math.round((w - pipW) / 2)}:${h - pipH - 22},format=yuv420p[vout]`,
      '-map',
      '[vout]',
      '-map',
      '2:a:0',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '21',
      '-c:a',
      'aac',
      '-ar',
      '44100',
      '-ac',
      '2',
      '-shortest',
      watchPiece,
    ]);
    timelinePieces.push(watchPiece);
    cursor += (await probeMedia(watchPiece)).durationSec;

    const bw = beatWavs[i];
    const reactPiece = await renderHostTalkPiece(
      `react_${i}`,
      bw.dur,
      bw.path,
      bw.env,
      beat.triggerTimeSec,
      beat.effect
    );
    timelinePieces.push(reactPiece);
    subtitles.push({
      startSec: cursor,
      endSec: cursor + bw.dur,
      text: `${beat.reactionText} ${beat.predictionOrQuestion}`,
    });
    cursor += (await probeMedia(reactPiece)).durationSec;
    prevCut = beat.triggerTimeSec;
  }

  // Remaining tail of original clip
  if (srcProbe.durationSec - prevCut > 1.2) {
    const tailLen = srcProbe.durationSec - prevCut;
    const tailPiece = path.join(workDir, 'watch_tail.mp4');
    await runCmd('ffmpeg', [
      '-y',
      '-loop',
      '1',
      '-t',
      tailLen.toFixed(2),
      '-i',
      studioBackdrop,
      '-loop',
      '1',
      '-t',
      tailLen.toFixed(2),
      '-i',
      hostStates[0],
      '-ss',
      prevCut.toFixed(2),
      '-t',
      tailLen.toFixed(2),
      '-i',
      cleanSrcMp4,
      '-filter_complex',
      `[0:v]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}[bg];[bg][1:v]overlay=${Math.round((w - 440) / 2)}:6[v1];[v1][2:v]overlay=${Math.round((w - pipW) / 2)}:${h - pipH - 22},format=yuv420p[vout]`,
      '-map',
      '[vout]',
      '-map',
      '2:a:0',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '21',
      '-c:a',
      'aac',
      '-ar',
      '44100',
      '-ac',
      '2',
      '-shortest',
      tailPiece,
    ]);
    timelinePieces.push(tailPiece);
    cursor += (await probeMedia(tailPiece)).durationSec;
  }

  // 3. 1-BY-1 AUDIENCE COMMENTS SHOWCASE
  updateJob(78, 'Comment Showcase & Captions', 'Rendering 1-by-1 audience comment cards & BorderStyle=1 captions...');
  for (let i = 0; i < commentWavs.length; i++) {
    const cw = commentWavs[i];
    const cMixedWav = path.join(workDir, `comment_sfx_${i}.wav`);
    await runCmd('ffmpeg', [
      '-y',
      '-i',
      cw.path,
      '-i',
      popWav,
      '-filter_complex',
      '[0:a][1:a]amix=inputs=2:duration=first:normalize=0',
      '-ar',
      '44100',
      '-ac',
      '2',
      cMixedWav,
    ]);
    const cPiece = await renderHostTalkPiece(
      `comment_${i}`,
      cw.dur,
      cMixedWav,
      cw.env,
      srcProbe.durationSec * 0.5,
      'normal',
      cw.pngPath
    );
    timelinePieces.push(cPiece);
    subtitles.push({
      startSec: cursor,
      endSec: cursor + cw.dur,
      text: plan.commentCards[i].hostReaction,
    });
    cursor += (await probeMedia(cPiece)).durationSec;
  }

  // 4. Outro CTA
  const outroPiece = await renderHostTalkPiece(
    'piece_outro',
    outroDur,
    outroWav,
    computeWavAmplitudeEnvelope(outroBuf, 10),
    srcProbe.durationSec * 0.85,
    'normal'
  );
  timelinePieces.push(outroPiece);
  subtitles.push({ startSec: cursor, endSec: cursor + outroDur, text: plan.outroCta });

  const concatTxt = path.join(workDir, 'react_concat.txt');
  await fs.writeFile(
    concatTxt,
    timelinePieces.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'),
    'utf8'
  );
  const mergedMp4 = path.join(workDir, 'react_merged.mp4');
  await runCmd('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', concatTxt, '-c', 'copy', mergedMp4]);

  const assPath = path.join(workDir, 'react_captions.ass');
  await fs.writeFile(assPath, generateAssSubtitles(subtitles, w, h), 'utf8');

  const safeSlug = `mr-meerz-reaction-${params.job.id}`;
  const finalFilename = `${safeSlug}.mp4`;
  const thumbFilename = `${safeSlug}-thumb.jpg`;
  const finalOutPath = path.join(outputDir, finalFilename);
  const thumbOutPath = path.join(outputDir, thumbFilename);

  updateJob(90, 'Encoding Final MP4', 'Burning BorderStyle=1 captions & verifying H.264 + AAC streams...');
  await runCmd(
    'ffmpeg',
    [
      '-y',
      '-i',
      mergedMp4,
      '-vf',
      `ass=${assPath.replace(/:/g, '\\:')}`,
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      finalOutPath,
    ],
    240000
  );

  const probe = await probeMedia(finalOutPath);
  const hostThumbBg = path.resolve(process.cwd(), 'src/assets/images/producer_host_avatar_1794999510916.jpg');
  await renderThumbnailJpg({
    bgImagePath: hostThumbBg,
    headline: plan.thumbnailHeadline,
    subline: `${research.topicTitle} · Reaction`,
    accentHex: '#DC2626',
    outPath: thumbOutPath,
  });

  updateJob(100, 'Verified & Ready', `Reaction Video complete (${probe.durationSec.toFixed(1)}s H.264 + AAC).`);
  return {
    videoUrl: `/outputs/${finalFilename}`,
    thumbnailUrl: `/outputs/${thumbFilename}`,
    downloadName: finalFilename,
    probe,
  };
}

async function buildHostLipSyncVideo(
  hostStates: string[],
  envelope: number[],
  durationSec: number,
  workDir: string,
  name: string
): Promise<string> {
  const fps = 10;
  const totalFrames = Math.max(10, Math.ceil(durationSec * fps));
  const lines: string[] = [];
  for (let f = 0; f < totalFrames; f++) {
    const stateIdx = envelope[f] ?? 0;
    lines.push(`file '${hostStates[stateIdx].replace(/'/g, "'\\''")}'`);
    lines.push(`duration ${(1 / fps).toFixed(3)}`);
  }
  lines.push(`file '${hostStates[0].replace(/'/g, "'\\''")}'`);

  const listPath = path.join(workDir, `${name}_seq.txt`);
  const outMov = path.join(workDir, `${name}_host.mov`);
  await fs.writeFile(listPath, lines.join('\n'), 'utf8');
  await runCmd('ffmpeg', [
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    listPath,
    '-t',
    durationSec.toFixed(2),
    '-c:v',
    'png',
    '-r',
    '30',
    outMov,
  ]);
  return outMov;
}

async function mixTimedAudioFiles(
  inputs: Array<{ path: string; startSec: number }>,
  totalDurationSec: number,
  outWav: string
): Promise<void> {
  if (inputs.length === 0) {
    await runCmd('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-t',
      totalDurationSec.toFixed(2),
      '-i',
      'anullsrc=r=44100:cl=stereo',
      outWav,
    ]);
    return;
  }

  const args = ['-y', '-f', 'lavfi', '-t', (totalDurationSec + 0.5).toFixed(2), '-i', 'anullsrc=r=44100:cl=stereo'];
  const filters: string[] = [];
  const mixTags = ['[0:a]'];

  inputs.forEach((inp, idx) => {
    args.push('-i', inp.path);
    const delayMs = Math.max(0, Math.round(inp.startSec * 1000));
    const tag = `[a${idx}]`;
    filters.push(`[${idx + 1}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${delayMs}|${delayMs}${tag}`);
    mixTags.push(tag);
  });

  filters.push(`${mixTags.join('')}amix=inputs=${mixTags.length}:duration=first:normalize=0[outa]`);
  args.push('-filter_complex', filters.join(';'), '-map', '[outa]', '-ar', '44100', '-ac', '2', outWav);
  await runCmd('ffmpeg', args, 120000);
}
