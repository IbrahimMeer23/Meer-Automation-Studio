export const MR_MEER_LOCKED_SPEC = {
  channelName: 'Mr Meer Official',
  channelUpper: 'MR MEER OFFICIAL',
  channelHandle: '@MRMEEROFFICIAL',
  voiceName: 'Charon' as const,
  voiceStyle:
    'Warm, natural, authentic adult Pakistani male documentary narrator like Dhruv Rathee, relaxed yet engaging conversational Urdu storytelling with natural human breath pauses, rich chest resonance, zero robotic tone',
  // Natural studio broadcast chest warmth + crystal clarity (-14 LUFS, zero artificial pitch shift)
  voiceMasterFilter:
    'highpass=f=70,equalizer=f=125:width_type=h:width=100:g=2.4,equalizer=f=320:width_type=h:width=150:g=-1.8,equalizer=f=2600:width_type=h:width=1000:g=2.4,acompressor=threshold=-17dB:ratio=3:attack=10:release=110,loudnorm=I=-14:TP=-1.2:LRA=7',
  // Dual sidechain mix: Atmospheric BGM stays rich underneath while ducking cleanly so loud deep male voice dominates 100%
  dualDuckMixFilter:
    '[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.40[mus];[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,asplit=3[vo_sc1][vo_sc2][vo_mix];[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=0.68[sfx];[mus][vo_sc1]sidechaincompress=threshold=0.020:ratio=3.4:attack=12:release=180[mus_ducked];[sfx][vo_sc2]sidechaincompress=threshold=0.020:ratio=4.8:attack=10:release=160[sfx_ducked];[mus_ducked][vo_mix][sfx_ducked]amix=inputs=3:duration=first:dropout_transition=1:normalize=0,alimiter=limit=0.96[outa]',
  showTopTimelineBar: false,
  showCaptionShadeBox: false,
  showTopHeadlines: false,
  minimalTextOnly: true, // Show short 1-3 word callouts/numbers ONLY on key reveal points
  maxCalloutWords: 3,
  cleanViewportTargetPct: 82, // 80%+ frame stays clean 3D/visuals
  native1080pZeroBlur: true,
  requireOpeningScrollHook: true,
  requireTopicCommentQuestionEnd: true,
  requireClosingSubscribeCta: true,
  requireAutoYouTubeSeoPack: true,
  thumbnailCharacterSide: 'left' as const,
  thumbnailStyle: 'photorealistic_cinematic' as const,
  checkpointResumePhrase: 'continue video making',
  endPortraitThumbnailSec: 0.125, // Last 3 frames at 24fps = High-CTR Thumbnail
  portraitWidth: 1080,
  portraitHeight: 1920,
  fps: 24,
  // Dhruv Rathee Bright Editorial Look (prevents YouTube shadow crush & keeps visuals punchy on mobile screens)
  brightEditorialBrollFilter: 'eq=contrast=1.06:saturation=1.18:brightness=0.06:gamma=1.10',
  brightStudioBgFilter: 'eq=contrast=1.04:saturation=1.14:brightness=0.08:gamma=1.12',
  editorialCanvasBg: 'linear-gradient(145deg, #131e36 0%, #1d2b48 52%, #111a2e 100%)',
  youtubeColorSpaceArgs: ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'],
} as const;

// Locked Tactile Motion-Graphics Shorts Style (studied & adapted from Meanwhile Mayank mobile AST kit)
export const MAYANK_SHORTS_LOCKED_SPEC = {
  styleId: 'mayank_tactile_shorts_v1',
  width: 1080,
  height: 1920,
  fps: 30,
  assetsRoot: 'server/assets/mayank',
  fonts: {
    display: 'server/assets/mayank/fonts/Anton-Regular.ttf',
    serifBold: 'server/assets/mayank/fonts/NotoSerif-Bold.ttf',
    serifRegular: 'server/assets/mayank/fonts/NotoSerif-Regular.ttf',
  },
  overlay: {
    grainTexture: 'server/assets/mayank/textures/grain.png',
    centerFoldCrease: true,
    leftBinderDots: true,
    topLeftContrastVignette: true,
  },
  typography: {
    positionZone: 'top_left_28_percent', // Top 28% reserved for 2-line Anton titles; bottom 70% for physical props
    twoBeatStagger: true,
    uppercaseDisplay: true,
  },
  worlds: [
    'mustard_paper.jpg',
    'walnut_desk_top.jpg',
    'emerald_tiles.jpg',
    'teal_cloth_top.jpg',
    'stomach_cutaway_burgundy.jpg',
    'tea_liquid_macro.jpg',
    'kitchen_blur.jpg',
    'office_desk_blur.jpg',
    'chai_tapri_dusk_blur.jpg',
  ],
  sfxDir: 'server/assets/mayank/sfx',
  sfxMap: {
    whoosh: 'whoosh.wav',
    paper: 'paper.wav',
    click: 'click.wav',
    tick: 'tick.wav',
    thud: 'thud.wav',
    pop: 'pop.wav',
    riser: 'riser.wav',
    ding: 'ding_soft.wav',
  },
  pacingRules: {
    maxStaticGapSec: 2.0,
    cameraFramingIntervalSec: 3.5,
    scriptRateWordsPerSec: 2.0,
    stepsOrder: ['pain', 'poke', 'reason', 'fix_music_switch', 'payoff', 'cta'] as const,
  },
  audioMaster: {
    integratedLufs: -14,
    truePeakDb: -1.0,
    musicSwitchOnFix: true, // Dark ambient bed switches to calm cozy bed at the Fix line
  },
} as const;

