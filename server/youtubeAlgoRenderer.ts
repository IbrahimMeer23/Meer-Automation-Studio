import crypto from 'node:crypto';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI, Modality } from '@google/genai';
import { chromium, type Browser, type Page } from 'playwright';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import { getGeminiClient } from './gemini.ts';
import { generateAssSubtitles, probeMedia, runCmd } from './media.ts';
import { MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { ProductionJob } from './types.ts';

let cachedYtTtsClient: GoogleGenAI | null = null;
function getYtTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is missing.');
  if (!cachedYtTtsClient) {
    cachedYtTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedYtTtsClient;
}

export const YOUTUBE_ALGO_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'YouTube Algorithm Exposé: Watch Time Kyun Badhaya Gaya? — Dark Secrets Jo Chupaye Jate Hain!',
    '70% Videos Aap Khud Nahi Chunte! YouTube AI Ka Asli Jaal | Mr Meer Official',
    '1K Channel Kaise Grow Karein? YouTube Retention & Session Time Ka Asli Sach!',
  ],
  description:
    'Raat ke do baje aap sirf ek video dekhne YouTube kholte hain — aur jab sar uthate hain toh subah ho chuki hoti hai! Aaj ki is special Mr Meer Official investigative documentary mein hum expose kar rahe hain YouTube Algorithm ka poora sach: October 2012 mein YouTube ne Views ko maar kar Watch Time kyun laya, Google Brain ke 2016 research paper mein kya khufiya raaz likha tha, 70% views AI recommendations se kaise aate hain, Shorts ka dopamine loop aur 8-minute mid-roll ads kaise kaam karte hain, aur 1K chhote creators pehle 30 seconds mein kaise fail ya viral hote hain!\n\nAapke khayal mein kya YouTube ka algorithm creators ki madad karta hai ya viewers ko sirf screen par bandh kar rakhta hai? Comment mein zaroor batayein aur Mr Meer Official ko SUBSCRIBE karein!\n\n#YouTubeAlgorithm #WatchTimeSecret #MrMeerOfficial #YouTubeExpose #RomanUrduDocumentary #CreatorSecrets #YouTubeGrowth',
  tags: 'mr meer official, youtube algorithm exposed urdu, why youtube increased watch time, youtube watch time secret roman urdu, dhruv rathee style documentary, youtube retention secrets, 70 percent youtube recommendations, google brain youtube paper, 1k channel grow tips urdu',
  hashtags: ['#YouTubeExpose', '#WatchTimeTrap', '#MrMeerOfficial', '#AlgorithmSecrets', '#RomanUrduDocumentary'],
  pinnedComment:
    'Aap roz YouTube ya Shorts par kitne ghante guzarte hain — aur aapke khayal mein sabse mushkil kya hai: CTR lana ya pehle 30 seconds mein Retention rokna? Comment mein batayein!',
};

type HostPoseKey = 'explain' | 'warning' | 'think';
type BeatKind = 'ae_motion' | 'montage' | 'studio_host';

type AeSceneId =
  | 'ae_cold_open_hud'
  | 'ae_paper_2012_shift'
  | 'ae_chart_clicks_vs_watch'
  | 'ae_brain_2016_paper'
  | 'ae_rabbit_hole_web'
  | 'ae_world_map_zoom'
  | 'ae_shorts_dopamine_loop'
  | 'ae_retention_cliff_playbook';

type MediaVisualKey =
  | 'vid_edit_1'
  | 'vid_camera_1'
  | 'vid_scroll_1'
  | 'vid_graph_1'
  | 'vid_server_2'
  | 'vid_money_1'
  | 'vid_studio_1'
  | 'vid_crowd_1'
  | 'vid_gaming_1'
  | 'vid_typing_1'
  | 'vid_cyber_1'
  | 'vid_cyber_2'
  | 'vid_neural_1'
  | 'vid_phone_1'
  | 'vid_bank_1'
  | 'ai_control_room'
  | 'ai_2005_dorm'
  | 'ai_hypnosis_crowd'
  | 'ai_creator_burnout'
  | 'ai_vault_playbutton'
  | 'ai_puppet_algo';

type SfxKey =
  | 'tick'
  | 'shutter'
  | 'bass_drop'
  | 'paper'
  | 'typewriter'
  | 'glitch'
  | 'swoosh'
  | 'whoosh_deep'
  | 'whoosh_fast'
  | 'boom'
  | 'riser'
  | 'impact'
  | 'slide'
  | 'select'
  | 'pop'
  | 'chime';

interface BeatSpec {
  id: string;
  chapter: string;
  text: string;
  kind: BeatKind;
  aeScene?: AeSceneId;
  montageShots?: Array<{ key: MediaVisualKey; zoomMode: 'in' | 'out' | 'crash'; startSec?: number }>;
  hostPose?: HostPoseKey;
  kineticBadge?: { top: string; main: string; accent: string };
  sfxOnStart?: SfxKey;
  sfxMid?: SfxKey;
}

const W = 1920;
const H = 1080;
const FPS = 24;

// 26 tightly scripted, suspense-driven Exposé beats (~8.6–9.2 min, 100% Pure Roman Urdu)
const DOCUMENTARY_BEATS: BeatSpec[] = [
  // COLD OPEN (0:00 - 0:44) — In Media Res, zero channel intro first!
  {
    id: 'b01_cold_open',
    chapter: 'COLD OPEN',
    text: 'Raat ke do baje aap sirf ek chhoti video dekhne ke liye YouTube kholte hain — lekin jab achanak sar utha kar ghadi dekhte hain, toh subah ke chaar baj chuke hote hain. Aapne woh baaki baees videos khud nahi chuni thin!',
    kind: 'ae_motion',
    aeScene: 'ae_cold_open_hud',
    sfxOnStart: 'tick',
    sfxMid: 'bass_drop',
  },
  {
    id: 'b02_hook_twist',
    chapter: 'COLD OPEN',
    text: 'Aapki ungliyon ko scroll karwane ke peeche duniya ka sabse tez artificial intelligence nizam baitha hai, jisne jaan-boojh kar Watch Time ko ek aisa jaal banaya ke aaj duniya ka sattar feesad waqt khud YouTube ki machine muqarrar karti hai. Aaj Mr Meer Official par hum is poore nizam ko expose karne ja rahe hain!',
    kind: 'montage',
    montageShots: [
      { key: 'ai_hypnosis_crowd', zoomMode: 'crash' },
      { key: 'vid_scroll_1', zoomMode: 'in', startSec: 1.0 },
      { key: 'ai_vault_playbutton', zoomMode: 'in' },
    ],
    sfxOnStart: 'riser',
    sfxMid: 'shutter',
  },

  // ACT 1 — THE 2012 CLICK-TO-WATCH-TIME COUP
  {
    id: 'b03_2005_click_era',
    chapter: '01 · 2012 KA KHUFIYA MOD',
    text: 'Is raaz ko samajhne ke liye humein do hazaar paanch se do hazaar gyarah ke us purane YouTube par jana hoga jab naya naya internet aam ho raha tha. Us zamane mein YouTube ka algorithm bilkul seedha tha: jis video par sabse zyada clicks aur views aate the, wohi video homepage par top par chalti thi!',
    kind: 'montage',
    montageShots: [
      { key: 'ai_2005_dorm', zoomMode: 'in' },
      { key: 'vid_edit_1', zoomMode: 'out', startSec: 1.5 },
      { key: 'vid_camera_1', zoomMode: 'in', startSec: 1.0 },
    ],
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'shutter',
  },
  {
    id: 'b04_clickbait_crisis',
    chapter: '01 · 2012 KA KHUFIYA MOD',
    text: 'Lekin is chhote se rule ka faida utha kar hazaron creators ne nakli thumbnails aur jhootay titles lagane shuru kar diye. Log video par click toh karte, magar das second mein band karke chale jate — aur Google ke advertisers ne shikayat shuru kar di ke hamare ads koi poora dekh hi nahi raha!',
    kind: 'studio_host',
    hostPose: 'explain',
    kineticBadge: { top: '2011 CRISIS', main: '10 SEC EXIT', accent: 'ADVERTISERS NARAZ' },
    sfxOnStart: 'pop',
    sfxMid: 'glitch',
  },
  {
    id: 'b05_oct_2012_memo',
    chapter: '01 · 2012 KA KHUFIYA MOD',
    text: 'Tab October do hazaar barah mein YouTube ke headquarter se ek khufiya elaan hua jisne poora internet badal diya. YouTube ne Views ko maar kar ek naye badshah ka ailaan kiya — aur uska naam rakha gaya Watch Time! Ab yeh zaroori nahi tha ke kitne logon ne click kiya, balki yeh ke aap kitni der screen se chipke rahe!',
    kind: 'ae_motion',
    aeScene: 'ae_paper_2012_shift',
    sfxOnStart: 'paper',
    sfxMid: 'typewriter',
  },
  {
    id: 'b06_clicks_vs_watch_chart',
    chapter: '01 · 2012 KA KHUFIYA MOD',
    text: 'Is ek faisle ka asar itna gehra tha ke do hazaar barah ke baad chhoti do minute wali comedy clips raaton raat gayab hone lagin, aur lambi kahanian, podcasts aur gehri documentaries ka graph seedha aasmaan par chadh gaya. Jahan sirf views ka daur khatam hua, wahin se asal Watch Time ki daud shuru hui!',
    kind: 'ae_motion',
    aeScene: 'ae_chart_clicks_vs_watch',
    sfxOnStart: 'slide',
    sfxMid: 'boom',
  },
  {
    id: 'b06b_gaming_boom_casualty',
    chapter: '01 · 2012 KA KHUFIYA MOD',
    text: 'Iska sabse bada saboot do hazaar barah aur terah mein dekha gaya jab teen minute wale animators aur sketch channels raaton raat khatam ho gaye — jabke bees se pachees minute ki gaming aur commentary videos banane wale creators achanak duniya ke sabse bade channels ban kar ubhray!',
    kind: 'montage',
    montageShots: [
      { key: 'vid_gaming_1', zoomMode: 'crash', startSec: 1.0 },
      { key: 'vid_studio_1', zoomMode: 'in', startSec: 1.0 },
      { key: 'ai_2005_dorm', zoomMode: 'out' },
    ],
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'shutter',
  },

  // ACT 2 — GOOGLE BRAIN 2016 & THE 70% SECRET
  {
    id: 'b07_google_brain_intro',
    chapter: '02 · GOOGLE BRAIN AUR SATTAR FEESAD RAAZ',
    text: 'Lekin dosto, asli khel abhi shuru bhi nahi hua tha! Do hazaar solah mein Google ki sabse taqatwar AI team, Google Brain, ne YouTube ke liye ek naya deep neural network tayyar kiya — aur is par aik official research paper bhi shaya kiya gaya jisse aam creators aaj tak anjaan hain.',
    kind: 'montage',
    montageShots: [
      { key: 'vid_neural_1', zoomMode: 'crash', startSec: 1.0 },
      { key: 'ai_control_room', zoomMode: 'in' },
      { key: 'vid_server_2', zoomMode: 'out', startSec: 2.0 },
    ],
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'bass_drop',
  },
  {
    id: 'b08_2016_paper_highlight',
    chapter: '02 · GOOGLE BRAIN AUR SATTAR FEESAD RAAZ',
    text: 'Is research paper mein saaf likha tha ke YouTube ka AI sirf aapki pasand nahi dekhta, balki lakhon videos mein se har user ke liye Expected Watch Time calculate karta hai. Yani woh video dikhai jati hai jo aapke dimag ko sabse zyada der tak agle video par hold kar sake!',
    kind: 'ae_motion',
    aeScene: 'ae_brain_2016_paper',
    sfxOnStart: 'paper',
    sfxMid: 'typewriter',
  },
  {
    id: 'b09_70_percent_confession',
    chapter: '02 · GOOGLE BRAIN AUR SATTAR FEESAD RAAZ',
    text: 'Aur phir woh sabse bada sach samne aaya jab YouTube ke Chief Product Officer Neal Mohan ne khud tasleem kiya ke YouTube par dekhe jaane wale kul waqt ka sattar feesad hissa users khud search nahi karte — balki YouTube ka recommendation AI unhein khud dikhata hai!',
    kind: 'studio_host',
    hostPose: 'warning',
    kineticBadge: { top: 'OFFICIAL PROOF', main: '70% AI CONTROL', accent: 'USER SEARCH NAHI' },
    sfxOnStart: 'impact',
    sfxMid: 'select',
  },
  {
    id: 'b10_rabbit_hole_network',
    chapter: '02 · GOOGLE BRAIN AUR SATTAR FEESAD RAAZ',
    text: 'Iska matlab kya hai? Jab aap ek seedhi si cooking ya cricket video dekhte hain, toh AI aahista aahista aapko us se zyada jazbati, us se zyada hairat-angez aur us se zyada shock karne wali agli video par dhakelta jata hai — taake autoplay button kabhi rukne na paaye!',
    kind: 'ae_motion',
    aeScene: 'ae_rabbit_hole_web',
    sfxOnStart: 'glitch',
    sfxMid: 'pop',
  },
  {
    id: 'b10b_emotion_outrage_signal',
    chapter: '02 · GOOGLE BRAIN AUR SATTAR FEESAD RAAZ',
    text: 'Aur sabse hairan kun baat yeh hai ke algorithm ko is se farq hi nahi padta ke aapko video pasand aayi ya aap gussa ho kar comment kar rahe hain! Jab aap gussay mein lambi behas padhte hain aur video chalti rehti hai, toh AI ke hisab se woh Watch Time kamyab ho jata hai!',
    kind: 'studio_host',
    hostPose: 'warning',
    kineticBadge: { top: 'AI TRUTH', main: 'ANGER = RETENTION', accent: 'EMOTION PAR KHEL' },
    sfxOnStart: 'impact',
    sfxMid: 'glitch',
  },

  // ACT 3 — MONEY, MID-ROLL ADS & SHORTS DOPAMINE TRAP
  {
    id: 'b11_money_equation',
    chapter: '03 · PAISA, ADS AUR DOPAMINE JAAL',
    text: 'Lekin aakhir YouTube chahta kya hai ke aap paanch minute ki jagah chaalis minute video dekhein? Jawaab bilkul aasaan aur karobari hai: jitna zyada Watch Time, utne zyada mid-roll ads, aur utna hi zyada arbon dollar ka munafa Google ke khazane mein!',
    kind: 'montage',
    montageShots: [
      { key: 'vid_money_1', zoomMode: 'crash', startSec: 1.0 },
      { key: 'vid_graph_1', zoomMode: 'in', startSec: 0.5 },
      { key: 'ai_puppet_algo', zoomMode: 'in' },
    ],
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'boom',
  },
  {
    id: 'b12_eight_minute_rule',
    chapter: '03 · PAISA, ADS AUR DOPAMINE JAAL',
    text: 'Ghaur karein ke pehle das minute ki video par izafi mid-roll ads milte the, aur phir YouTube ne usey ghata kar aath minute kar diya. Kyun? Kyunki AI ne dekha ke aath se barah minute ki documentaries aur kahanian par log sabse zyada ads bina skip kiye dekh jate hain!',
    kind: 'studio_host',
    hostPose: 'think',
    kineticBadge: { top: 'MID-ROLL SECRET', main: '8 MIN SWEET SPOT', accent: 'DOUBLE AD REVENUE' },
    sfxOnStart: 'slide',
    sfxMid: 'select',
  },
  {
    id: 'b13_world_map_south_asia',
    chapter: '03 · PAISA, ADS AUR DOPAMINE JAAL',
    text: 'Aur jab saste mobile data ka daur aaya toh Silicon Valley ki nazar seedha South Asia — yani Pakistan aur India ke un pachaas karor naye smartphone users par padi jo har roz teen se chaar ghante YouTube par guzarne lage. Yahan ka har click ab AI ko sikhane ke liye ek naya data point tha!',
    kind: 'ae_motion',
    aeScene: 'ae_world_map_zoom',
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'select',
  },
  {
    id: 'b14_shorts_dopamine_war',
    chapter: '03 · PAISA, ADS AUR DOPAMINE JAAL',
    text: 'Lekin jab TikTok ne duniya bhar ka Watch Time churana shuru kiya, toh YouTube ne apne hi lambay format ke saath ek aur teer chala diya: YouTube Shorts! Pandrah second ke is loop ne insani dimag mein wohi dopamine jhatka paida kiya ke log ghanton bina soche neeche swipe karte chale jate hain.',
    kind: 'ae_motion',
    aeScene: 'ae_shorts_dopamine_loop',
    sfxOnStart: 'glitch',
    sfxMid: 'tick',
  },
  {
    id: 'b15_creator_burnout_truth',
    chapter: '03 · PAISA, ADS AUR DOPAMINE JAAL',
    text: 'Magar is sab ke beech sabse bada nuksan un naye creators ka hua jo raat teen baje tak mehnat karke video edit karte hain — aur jab upload karte hain toh sirf do sau views par unki video ruk jati hai. Kyun ek channel raaton raat million par jata hai aur doosra ek hazar par hi phansa rehta hai?',
    kind: 'montage',
    montageShots: [
      { key: 'ai_creator_burnout', zoomMode: 'in' },
      { key: 'vid_typing_1', zoomMode: 'crash', startSec: 2.0 },
      { key: 'vid_edit_1', zoomMode: 'out', startSec: 1.5 },
    ],
    sfxOnStart: 'riser',
    sfxMid: 'shutter',
  },

  // ACT 4 — THE HIDDEN CREATOR SECRETS (RETENTION CLIFF + SESSION TIME)
  {
    id: 'b16_30_second_cliff',
    chapter: '04 · CHHOTE CHANNELS KE ASLI SECRETS',
    text: 'Chaliye ab woh teen khufiya algorithm secrets kholte hain jo bade YouTubers kabhi khul kar nahi batate! Pehla secret hai Thirty Second Retention Cliff: jab aap video upload karte hain, toh YouTube usey pehle kuch sau logon ko dikhata hai — aur agar unmein se aadhe log pehle tees second mein bhaag gaye, toh algorithm us video ko wahin dafan kar deta hai!',
    kind: 'ae_motion',
    aeScene: 'ae_retention_cliff_playbook',
    sfxOnStart: 'impact',
    sfxMid: 'tick',
  },
  {
    id: 'b17_pattern_interrupt_secret',
    chapter: '04 · CHHOTE CHANNELS KE ASLI SECRETS',
    text: 'Isi liye Dhruv Rathee aur duniya ke bade documentary channels kabhi apna intro logo shuru mein nahi lagate. Har teen se chaar second baad woh frame badalte hain — kabhi camera zoom, kabhi map animation, kabhi sound riser — taake viewer ki aankh kabhi bore na ho aur retention graph seedha tika rahe!',
    kind: 'montage',
    montageShots: [
      { key: 'vid_typing_1', zoomMode: 'crash', startSec: 6.0 },
      { key: 'vid_camera_1', zoomMode: 'in', startSec: 3.0 },
      { key: 'ai_control_room', zoomMode: 'out' },
    ],
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'shutter',
  },
  {
    id: 'b18_session_time_secret',
    chapter: '04 · CHHOTE CHANNELS KE ASLI SECRETS',
    text: 'Doosra aur sabse chhupa hua secret jise nabbe feesad creators nahi jaante, usay kehte hain Session Time! YouTube sirf aapki video ka Watch Time nahi dekhta — woh yeh dekhta hai ke aapki video dekhne ke baad viewer YouTube band karke chala gaya, ya aapki hi playlist ya agli video par aage badh gaya!',
    kind: 'studio_host',
    hostPose: 'explain',
    kineticBadge: { top: 'PRO SECRET #2', main: 'SESSION TIME', accent: 'ALGO KA FAVOURITE' },
    sfxOnStart: 'slide',
    sfxMid: 'select',
  },
  {
    id: 'b19_curiosity_gap_packaging',
    chapter: '04 · CHHOTE CHANNELS KE ASLI SECRETS',
    text: 'Teesra secret hai Packaging, yani Title aur Thumbnail ka One Plus One Equal Three formula. Agar aap thumbnail par wahi poora jumla likh denge jo title mein hai, toh koi click nahi karega — lekin jab thumbnail ek adhoora sawal dikhaye aur title uska suspense khole, tab CTR achanak dugna ho jata hai!',
    kind: 'montage',
    montageShots: [
      { key: 'vid_cyber_2', zoomMode: 'in', startSec: 1.5 },
      { key: 'vid_crowd_1', zoomMode: 'crash', startSec: 1.5 },
      { key: 'vid_scroll_1', zoomMode: 'in', startSec: 2.0 },
    ],
    sfxOnStart: 'pop',
    sfxMid: 'shutter',
  },
  {
    id: 'b19b_tags_myth_ab_testing',
    chapter: '04 · CHHOTE CHANNELS KE ASLI SECRETS',
    text: 'Ek aur bada jhoot jo naye creators ko phansa deta hai woh hain Video Tags! YouTube khud keh chuka hai ke tags ka ab koi khaas asar nahi raha — balki bade creators ek hi video par teen alag thumbnails ka live test karte hain taake dekhein kis par sabse zyada clicks aur pehle minute ki retention aati hai.',
    kind: 'studio_host',
    hostPose: 'think',
    kineticBadge: { top: 'MYTH BUSTED', main: 'TAGS BEKAR HAIN', accent: 'A/B THUMBNAIL JEET' },
    sfxOnStart: 'pop',
    sfxMid: 'select',
  },
  {
    id: 'b20_ai_satisfaction_2026',
    chapter: '04 · CHHOTE CHANNELS KE ASLI SECRETS',
    text: 'Aur aaj do hazaar chhabbees aur sattais ke daur mein YouTube ek qadam aur aage badh chuka hai: ab sirf lamba Watch Time kaafi nahi, balki Viewer Satisfaction Survey aur comments ka jazba bhi AI padhta hai. Yani agar logon ko waqai aapke research se kuch naya mila, tabhi algorithm aapko naye logon tak push karta hai!',
    kind: 'montage',
    montageShots: [
      { key: 'ai_puppet_algo', zoomMode: 'crash' },
      { key: 'vid_neural_1', zoomMode: 'in', startSec: 2.5 },
      { key: 'vid_graph_1', zoomMode: 'out', startSec: 1.5 },
    ],
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'bass_drop',
  },
  {
    id: 'b20b_returning_viewers_loop',
    chapter: '04 · CHHOTE CHANNELS KE ASLI SECRETS',
    text: 'Aur aakhri raaz jo Studio Analytics mein chhupa hota hai, usay kehte hain Returning Viewers! Jab koi viewer aaj aapki ek video dekhe aur teen din baad aapki agli video khud click kare, toh YouTube ka AI samajh jata hai ke yeh channel sirf ek ittefaq nahi balki ek asli brand hai!',
    kind: 'montage',
    montageShots: [
      { key: 'vid_bank_1', zoomMode: 'in', startSec: 1.5 },
      { key: 'ai_creator_burnout', zoomMode: 'out' },
      { key: 'ai_vault_playbutton', zoomMode: 'crash' },
    ],
    sfxOnStart: 'riser',
    sfxMid: 'chime',
  },

  // ACT 5 — FINAL VERDICT & MR MEER OFFICIAL CHALLENGE
  {
    id: 'b21_viewer_vs_creator',
    chapter: '05 · AAPKA FAISLA AUR MR MEER OFFICIAL',
    text: 'Toh dosto, asli haqeeqat yeh hai ke YouTube ka Watch Time algorithm ek do-dhaari talwar hai. Agar aap sirf be-maqsad scroll karte rahenge toh yeh machine aapke qeemti saal chura legi — lekin agar aap iske psychology ko samajh lein, toh yahi algorithm ek chhote creator ko bhi zero se hero bana sakta hai!',
    kind: 'studio_host',
    hostPose: 'think',
    kineticBadge: { top: 'ASAL HAQEEQAT', main: 'DO-DHAARI TALWAR', accent: 'CONTROL AAPKA HAI' },
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'chime',
  },
  {
    id: 'b22_final_cta',
    chapter: '05 · AAPKA FAISLA AUR MR MEER OFFICIAL',
    text: 'Ab aakhir mein aapke liye ek honest sawal: kya aapko lagta hai ke YouTube ka algorithm waqai acche creators ko upar lata hai, ya sirf unhein jo aapka waqt bandh kar lein? Neeche comment mein apni rai zaroor dein, video ko like karein, aur aisi hi khuli aur sachchi documentaries ke liye Mr Meer Official ko subscribe karna mat bhulein!',
    kind: 'studio_host',
    hostPose: 'warning',
    kineticBadge: { top: 'MR MEER OFFICIAL', main: 'COMMENT KAREIN', accent: 'SUBSCRIBE NOW' },
    sfxOnStart: 'chime',
    sfxMid: 'select',
  },
];

interface PreparedAssets {
  mus188: string;
  mus565: string;
  mus615: string;
  sfx: Record<SfxKey, string>;
  mediaPaths: Record<MediaVisualKey, string>;
  studioBgPan: string;
  hostAnchor: Record<HostPoseKey, string>;
  hostThumbWarning: string;
  vaultThumbBg: string;
  cinematicThumbBg: string;
}

function estimateWavF0Quick(wavBuf: Buffer): number | null {
  if (wavBuf.length < 4096) return null;
  let dataOffset = 44;
  for (let i = 12; i < Math.min(wavBuf.length - 8, 256); i++) {
    if (wavBuf[i] === 0x64 && wavBuf[i + 1] === 0x61 && wavBuf[i + 2] === 0x74 && wavBuf[i + 3] === 0x61) {
      dataOffset = i + 8;
      break;
    }
  }
  const hasRiff = wavBuf.subarray(0, 4).toString('ascii') === 'RIFF';
  const sr = hasRiff ? wavBuf.readUInt32LE(24) || 24000 : 24000;
  const startOffset = hasRiff ? dataOffset : 0;
  const totalSamples = Math.floor((wavBuf.length - startOffset) / 2);
  const win = Math.floor(sr * 0.035);
  const hop = Math.floor(sr * 0.14);
  const minLag = Math.floor(sr / 290);
  const maxLag = Math.floor(sr / 65);
  const f0s: number[] = [];
  for (let start = 0; start + win + maxLag < totalSamples && f0s.length < 32; start += hop) {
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
    if (bestR > 0.72 && bestLag > 0) f0s.push(sr / bestLag);
  }
  if (f0s.length < 5) return null;
  f0s.sort((a, b) => a - b);
  return f0s[Math.floor(f0s.length / 2)];
}

async function synthesizeUniformBaritoneWav(romanUrduText: string): Promise<{ buf: Buffer; fromCache: boolean }> {
  const cleanText = romanUrduText.replace(/\s+/g, ' ').trim();
  const cacheDir = path.resolve(process.cwd(), '.work', '.yt_tts_cache');
  await fs.mkdir(cacheDir, { recursive: true });
  const cacheKey = crypto.createHash('sha1').update(`yt_gemini_charon_v5|${cleanText}`).digest('hex');
  const cachePath = path.join(cacheDir, `${cacheKey}.wav`);

  try {
    const cached = await fs.readFile(cachePath);
    if (cached.length > 8192) {
      const f0 = estimateWavF0Quick(cached);
      if (!f0 || f0 < 168) {
        return { buf: cached, fromCache: true };
      }
    }
  } catch {
    // cache miss
  }

  let urduText = cleanText.replace(/\bMr Meer Official\b/gi, 'Mister Meer Official');
  try {
    const ai = getGeminiClient();
    const resp = await Promise.race([
      ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Convert this Pakistani Roman Urdu documentary script into crisp, natural Pakistani Urdu script (اردو) for an expressive human male Pakistani voice narrator.
STRICT RULES:
1. Output ONLY the final spoken text — NO explanations, NO parentheses, NO duplicate translations (NEVER write both "YouTube (یوٹیوب)" — write each term ONCE!).
2. Keep English tech/brand words cleanly in English Latin letters inside the Urdu sentence so pronunciation sounds like an educated Pakistani creator: "YouTube", "Watch Time", "Shorts", "Google", "Google Brain", "AI", "CTR", "Mister Meer Official" (NEVER transliterate Mister Meer into Urdu!), "Chief Product Officer", "Neal Mohan", "Expected Watch Time", "Session Time", "Retention Cliff", "Pattern Interrupt", "Dhruv Rathee", "TikTok", "South Asia", "Silicon Valley", "podcasts", "mid-roll ads", "autoplay", "algorithm", "documentaries", "comment", "like", "subscribe", "survey".
3. Write "Dosto" cleanly as "دوستو،" and use natural punctuation (، ؟ ۔) so pauses and human breathing sound authentic.

Script:
${urduText}`,
      }),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error('Gemini Urdu timeout')), 15000)),
    ]);
    if (resp.text?.trim()) {
      urduText = resp.text
        .replace(/\([^)]*\)/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }
  } catch {
    // keep normalized fallback text
  }

  const wrapPcm24kIfRaw = (buf: Buffer, mimeType?: string): Buffer => {
    if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'RIFF') return buf;
    const rateMatch = mimeType?.match(/rate=(\d+)/i);
    const sr = rateMatch ? Number(rateMatch[1]) : 24000;
    const header = Buffer.alloc(44);
    header.write('RIFF', 0);
    header.writeUInt32LE(36 + buf.length, 4);
    header.write('WAVE', 8);
    header.write('fmt ', 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(1, 22);
    header.writeUInt32LE(sr, 24);
    header.writeUInt32LE(sr * 2, 28);
    header.writeUInt16LE(2, 32);
    header.writeUInt16LE(16, 34);
    header.write('data', 36);
    header.writeUInt32LE(buf.length, 40);
    return Buffer.concat([header, buf]);
  };

  const ttsAi = getYtTtsClient();
  const models: Array<{ model: string; waitMs: number; supportsStyle: boolean }> = [
    { model: 'gemini-3.8-flash-tts', waitMs: 1500, supportsStyle: true },
    { model: 'gemini-3.8-flash-lite-tts', waitMs: 1500, supportsStyle: true },
    { model: 'gemini-2.5-flash-preview-tts', waitMs: 1500, supportsStyle: false },
  ];

  let rawAudioBuf: Buffer | null = null;
  let lastErr: unknown = null;

  for (const cfg of models) {
    for (let attempt = 1; attempt <= 1; attempt++) {
      try {
        const partPayload = cfg.supportsStyle
          ? { text: urduText, speechMetadata: { style: MR_MEER_LOCKED_SPEC.voiceStyle } }
          : { text: urduText };
        const resp = await Promise.race([
          ttsAi.models.generateContent({
            model: cfg.model,
            contents: [{ role: 'user', parts: [partPayload] }],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: MR_MEER_LOCKED_SPEC.voiceName },
                },
              },
            },
          }),
          new Promise<never>((_, rej) => setTimeout(() => rej(new Error(`${cfg.model} timeout`)), 30000)),
        ]);

        const inlineData = resp.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        if (!inlineData?.data) throw new Error(`${cfg.model} returned empty audio`);
        const candBuf = wrapPcm24kIfRaw(Buffer.from(inlineData.data, 'base64'), inlineData.mimeType);
        const f0 = estimateWavF0Quick(candBuf);
        if (f0 && f0 > 168) {
          throw new Error(`Unexpected high vocal pitch (${f0.toFixed(1)}Hz)`);
        }
        rawAudioBuf = candBuf;
        break;
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[YT-TTS] ${cfg.model} fast check skipped: ${msg.slice(0, 120)}`);
        break;
      }
    }
    if (rawAudioBuf) break;
  }

  // Fallback via Gemini 4 Live API (Charon native male voice, strict verbatim reading)
  if (!rawAudioBuf) {
    for (let attempt = 1; attempt <= 3; attempt++) {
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
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: MR_MEER_LOCKED_SPEC.voiceName } } },
            systemInstruction:
              'You are a strict verbatim documentary voiceover narrator. Speak ONLY the exact text sent by the user word-for-word in a warm, natural adult Pakistani male voice like Dhruv Rathee. NEVER add commentary, greetings, answers, or extra words.',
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
          turns: [{ role: 'user', parts: [{ text: `READ VERBATIM ONLY:\n${urduText}` }] }],
          turnComplete: true,
        });
        await Promise.race([donePromise, new Promise((r) => setTimeout(r, 32000))]);
        session.close();

        const pcm = Buffer.concat(pcmChunks);
        if (pcm.length < 48000) throw new Error(`gemini-4-live short PCM (${pcm.length} bytes)`);
        const candBuf = wrapPcm24kIfRaw(pcm, 'audio/pcm;rate=24000');
        const f0 = estimateWavF0Quick(candBuf);
        if (f0 && f0 > 168) throw new Error(`gemini-4-live high vocal pitch (${f0.toFixed(1)}Hz)`);
        rawAudioBuf = candBuf;
        break;
      } catch (err) {
        lastErr = err;
        console.warn(`[YT-TTS] gemini-4-live attempt ${attempt} failed: ${err instanceof Error ? err.message : String(err)}`);
        await new Promise((r) => setTimeout(r, 2500 * attempt));
      }
    }
  }

  if (!rawAudioBuf) {
    throw lastErr instanceof Error ? lastErr : new Error('Natural Gemini TTS synthesis failed for YouTube documentary.');
  }

  const tmpDir = path.join('/tmp', `yt_tts_${cacheKey}`);
  await fs.mkdir(tmpDir, { recursive: true });
  try {
    const inWav = path.join(tmpDir, 'in.wav');
    const outWav = path.join(tmpDir, 'out.wav');
    await fs.writeFile(inWav, rawAudioBuf);

    // Pure natural male Charon voice: subtle warm studio EQ + loudness mastery ONLY (NO pitch shifting!)
    await runCmd('ffmpeg', [
      '-y',
      '-threads',
      '2',
      '-i',
      inWav,
      '-af',
      MR_MEER_LOCKED_SPEC.voiceMasterFilter,
      '-ar',
      '44100',
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
      outWav,
    ]);

    const wavBuf = await fs.readFile(outWav);
    await fs.writeFile(cachePath, wavBuf).catch(() => {});
    return { buf: wavBuf, fromCache: false };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function prepareAssets(workDir: string): Promise<PreparedAssets> {
  const ytDir = path.resolve(process.cwd(), '.work', 'real_media_yt');
  const dfDir = path.resolve(process.cwd(), '.work', 'real_media_deepfake');
  const antiDir = path.resolve(process.cwd(), '.work', 'real_media_antimatter');
  const sharedDir = path.resolve(process.cwd(), '.work', 'real_media');
  const imgDir = path.resolve(process.cwd(), 'src', 'assets', 'images');

  const reqFile = (p: string) => {
    if (!fsSync.existsSync(p) || fsSync.statSync(p).size < 1024) {
      throw new Error(`Missing media asset: ${p}`);
    }
    return p;
  };
  const findImg = async (prefix: string) => {
    const files = await fs.readdir(imgDir);
    const matches = files.filter((f) => f.startsWith(prefix)).sort();
    if (matches.length === 0) throw new Error(`Missing image asset: ${prefix}`);
    return path.join(imgDir, matches[matches.length - 1]);
  };

  const [
    studioBg,
    rawExplain,
    rawWarning,
    rawThink,
    aiControl,
    aiDorm,
    aiCrowd,
    aiBurnout,
    aiVault,
    aiPuppet,
    cinematicThumbBg,
  ] = await Promise.all([
    findImg('deepfake_studio_bg_'),
    findImg('anime_host_explain_'),
    findImg('anime_host_warning_'),
    findImg('anime_host_think_'),
    findImg('yt_algo_control_room_'),
    findImg('yt_2005_dorm_pc_'),
    findImg('yt_hypnosis_crowd_'),
    findImg('yt_creator_burnout_'),
    findImg('yt_vault_playbutton_'),
    findImg('yt_puppet_algorithm_'),
    findImg('yt_cinematic_thumb_left_host_'),
  ]);

  const buildScaledKeyHost = async (srcJpg: string, outName: string, targetH: number): Promise<string> => {
    const outPng = path.join(workDir, outName);
    await runCmd('ffmpeg', [
      '-y',
      '-threads',
      '2',
      '-i',
      srcJpg,
      '-vf',
      `format=rgba,chromakey=0x00FF00:0.26:0.08,despill=type=green:mix=0.6:expand=0.2,scale=-1:${targetH}:flags=lanczos`,
      outPng,
    ]);
    return outPng;
  };

  const [ancExplain, ancWarning, ancThink, hostThumbWarning] = await Promise.all([
    buildScaledKeyHost(rawExplain, 'anc_explain.png', 940),
    buildScaledKeyHost(rawWarning, 'anc_warning.png', 940),
    buildScaledKeyHost(rawThink, 'anc_think.png', 940),
    buildScaledKeyHost(rawWarning, 'thumb_warn.png', 960),
  ]);

  const studioBgPan = path.join(workDir, 'studio_pan.jpg');
  await runCmd('ffmpeg', [
    '-y',
    '-threads',
    '2',
    '-i',
    studioBg,
    '-vf',
    'scale=2080:1170:force_original_aspect_ratio=increase,crop=2080:1170',
    '-q:v',
    '2',
    studioBgPan,
  ]);

  const trimSfx = async (src: string, outName: string, st: number, dur: number, vol: number) => {
    const out = path.join(workDir, outName);
    await runCmd('ffmpeg', [
      '-y',
      '-threads',
      '2',
      '-i',
      src,
      '-af',
      `atrim=start=${st.toFixed(2)}:duration=${dur.toFixed(2)},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.015,afade=t=out:st=${Math.max(0.05, dur - 0.12).toFixed(2)}:d=0.12,volume=${vol.toFixed(2)}`,
      '-ar',
      '44100',
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
      out,
    ]);
    return out;
  };

  const sfx: Record<SfxKey, string> = {
    tick: await trimSfx(reqFile(path.join(ytDir, 'sfx_tick.mp3')), 'sfx_tick.wav', 0.0, 2.2, 0.78),
    shutter: await trimSfx(reqFile(path.join(ytDir, 'sfx_shutter.mp3')), 'sfx_shutter.wav', 0.0, 0.45, 0.92),
    bass_drop: await trimSfx(reqFile(path.join(ytDir, 'sfx_bass_drop.mp3')), 'sfx_bass_drop.wav', 0.0, 1.3, 0.95),
    paper: await trimSfx(reqFile(path.join(dfDir, 'sfx_paper.mp3')), 'sfx_paper.wav', 0.0, 1.15, 0.92),
    typewriter: await trimSfx(reqFile(path.join(dfDir, 'sfx_typewriter.mp3')), 'sfx_typewriter.wav', 0.2, 1.35, 0.72),
    glitch: await trimSfx(reqFile(path.join(dfDir, 'sfx_glitch.mp3')), 'sfx_glitch.wav', 0.0, 0.95, 0.85),
    swoosh: await trimSfx(reqFile(path.join(dfDir, 'sfx_swoosh.mp3')), 'sfx_swoosh.wav', 0.0, 0.8, 0.9),
    whoosh_deep: await trimSfx(reqFile(path.join(sharedDir, 'sfx_whoosh_deep.mp3')), 'sfx_whoosh_deep.wav', 0.2, 1.2, 0.92),
    whoosh_fast: await trimSfx(reqFile(path.join(sharedDir, 'sfx_whoosh_fast.mp3')), 'sfx_whoosh_fast.wav', 0.45, 0.8, 0.88),
    boom: await trimSfx(reqFile(path.join(antiDir, 'sfx_boom.mp3')), 'sfx_boom.wav', 0.0, 2.0, 0.95),
    riser: await trimSfx(reqFile(path.join(antiDir, 'sfx_riser.mp3')), 'sfx_riser.wav', 0.0, 2.3, 0.90),
    impact: await trimSfx(reqFile(path.join(sharedDir, 'sfx_impact_big.mp3')), 'sfx_impact.wav', 1.1, 1.6, 0.92),
    slide: await trimSfx(reqFile(path.join(sharedDir, 'sfx_tech_slide.mp3')), 'sfx_slide.wav', 0.0, 1.1, 0.98),
    select: await trimSfx(reqFile(path.join(sharedDir, 'sfx_tech_select.mp3')), 'sfx_select.wav', 0.0, 0.5, 0.98),
    pop: await trimSfx(reqFile(path.join(sharedDir, 'sfx_pop_hard.mp3')), 'sfx_pop.wav', 0.0, 0.45, 0.95),
    chime: await trimSfx(reqFile(path.join(antiDir, 'sfx_chime.mp3')), 'sfx_chime.wav', 0.0, 1.4, 0.85),
  };

  return {
    mus188: reqFile(path.join(antiDir, 'mus_zem_188.mp3')),
    mus565: reqFile(path.join(antiDir, 'mus_zem_565.mp3')),
    mus615: reqFile(path.join(antiDir, 'mus_zem_615.mp3')),
    sfx,
    mediaPaths: {
      vid_edit_1: reqFile(path.join(ytDir, 'vid_edit_1.mp4')),
      vid_camera_1: reqFile(path.join(ytDir, 'vid_camera_1.mp4')),
      vid_scroll_1: reqFile(path.join(ytDir, 'vid_scroll_1.mp4')),
      vid_graph_1: reqFile(path.join(ytDir, 'vid_graph_1.mp4')),
      vid_server_2: reqFile(path.join(ytDir, 'vid_server_2.mp4')),
      vid_money_1: reqFile(path.join(ytDir, 'vid_money_1.mp4')),
      vid_studio_1: reqFile(path.join(dfDir, 'vid_mic_1.mp4')),
      vid_crowd_1: reqFile(path.join(ytDir, 'vid_crowd_1.mp4')),
      vid_gaming_1: reqFile(path.join(ytDir, 'vid_gaming_1.mp4')),
      vid_typing_1: reqFile(path.join(ytDir, 'vid_typing_1.mp4')),
      vid_cyber_1: reqFile(path.join(dfDir, 'vid_cyber_1.mp4')),
      vid_cyber_2: reqFile(path.join(dfDir, 'vid_phone_2.mp4')),
      vid_neural_1: reqFile(path.join(dfDir, 'vid_neural_1.mp4')),
      vid_phone_1: reqFile(path.join(dfDir, 'vid_phone_1.mp4')),
      vid_bank_1: reqFile(path.join(dfDir, 'vid_bank_1.mp4')),
      ai_control_room: aiControl,
      ai_2005_dorm: aiDorm,
      ai_hypnosis_crowd: aiCrowd,
      ai_creator_burnout: aiBurnout,
      ai_vault_playbutton: aiVault,
      ai_puppet_algo: aiPuppet,
    },
    studioBgPan,
    hostAnchor: {
      explain: ancExplain,
      warning: ancWarning,
      think: ancThink,
    },
    hostThumbWarning,
    vaultThumbBg: aiVault,
    cinematicThumbBg,
  };
}

async function assembleStereoPcmTrack(
  inputs: Array<{ path: string; startSec: number; gain?: number }>,
  totalSec: number,
  outWav: string
): Promise<void> {
  const sampleRate = 44100;
  const channels = 2;
  const totalFrames = Math.ceil(totalSec * sampleRate);
  const mixBuf = new Float32Array(totalFrames * channels);

  for (const inp of inputs) {
    const raw = await fs.readFile(inp.path);
    if (raw.length < 44) continue;
    let dataOffset = 44;
    let dataSize = raw.length - 44;
    for (let i = 12; i < Math.min(raw.length - 8, 512); i++) {
      if (raw[i] === 0x64 && raw[i + 1] === 0x61 && raw[i + 2] === 0x74 && raw[i + 3] === 0x61) {
        dataOffset = i + 8;
        dataSize = Math.min(raw.readUInt32LE(i + 4), raw.length - dataOffset);
        break;
      }
    }
    const srcChannels = raw.length >= 24 ? raw.readUInt16LE(22) || 2 : 2;
    const srcFrames = Math.floor(dataSize / (2 * srcChannels));
    const startFrame = Math.max(0, Math.round(inp.startSec * sampleRate));
    const gain = inp.gain ?? 1.0;

    for (let f = 0; f < srcFrames; f++) {
      const dstFrame = startFrame + f;
      if (dstFrame >= totalFrames) break;
      if (srcChannels === 1) {
        const s = (raw.readInt16LE(dataOffset + f * 2) / 32768) * gain;
        mixBuf[dstFrame * 2] += s;
        mixBuf[dstFrame * 2 + 1] += s;
      } else {
        const l = (raw.readInt16LE(dataOffset + f * 4) / 32768) * gain;
        const r = (raw.readInt16LE(dataOffset + f * 4 + 2) / 32768) * gain;
        mixBuf[dstFrame * 2] += l;
        mixBuf[dstFrame * 2 + 1] += r;
      }
    }
  }

  const pcmBytes = totalFrames * channels * 2;
  const outBuf = Buffer.allocUnsafe(44 + pcmBytes);
  outBuf.write('RIFF', 0);
  outBuf.writeUInt32LE(36 + pcmBytes, 4);
  outBuf.write('WAVE', 8);
  outBuf.write('fmt ', 12);
  outBuf.writeUInt32LE(16, 16);
  outBuf.writeUInt16LE(1, 20);
  outBuf.writeUInt16LE(channels, 22);
  outBuf.writeUInt32LE(sampleRate, 24);
  outBuf.writeUInt32LE(sampleRate * channels * 2, 28);
  outBuf.writeUInt16LE(channels * 2, 32);
  outBuf.writeUInt16LE(16, 34);
  outBuf.write('data', 36);
  outBuf.writeUInt32LE(pcmBytes, 40);

  for (let i = 0; i < totalFrames * channels; i++) {
    const v = Math.max(-1, Math.min(1, mixBuf[i]));
    outBuf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  await fs.writeFile(outWav, outBuf);
}

async function buildDocumentaryMusicBed(params: {
  mus188: string;
  mus565: string;
  mus615: string;
  totalSec: number;
  outWav: string;
}): Promise<void> {
  const seg1 = Math.min(200, params.totalSec * 0.36);
  const seg2 = Math.min(185, params.totalSec * 0.35);
  const seg3 = Math.max(40, params.totalSec - seg1 - seg2 + 4);
  await runCmd(
    'ffmpeg',
    [
      '-y',
      '-threads',
      '2',
      '-stream_loop',
      '-1',
      '-i',
      params.mus615,
      '-stream_loop',
      '-1',
      '-i',
      params.mus188,
      '-stream_loop',
      '-1',
      '-i',
      params.mus565,
      '-filter_complex',
      `[0:a]atrim=0:${seg1.toFixed(2)},asetpts=PTS-STARTPTS,volume=0.82[m0];[1:a]atrim=0:${seg2.toFixed(2)},asetpts=PTS-STARTPTS,volume=0.86[m1];[2:a]atrim=0:${seg3.toFixed(2)},asetpts=PTS-STARTPTS,volume=0.84[m2];[m0][m1]acrossfade=d=2.2:c1=tri:c2=tri[m01];[m01][m2]acrossfade=d=2.2:c1=tri:c2=tri,atrim=0:${params.totalSec.toFixed(2)},afade=t=in:st=0:d=0.6,afade=t=out:st=${Math.max(1, params.totalSec - 2.8).toFixed(2)}:d=2.6[outm]`,
      '-map',
      '[outm]',
      '-ar',
      '44100',
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
      params.outWav,
    ],
    180000
  );
}

function buildAeSceneHtml(sceneId: AeSceneId): string {
  const sharedCss = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1920px; height: 1080px; overflow: hidden;
      background: #07090f; color: #f8fafc;
      font-family: 'Montserrat', 'Noto Sans', Arial, sans-serif;
    }
    .grid-bg {
      position: absolute; inset: -60px;
      background-image:
        radial-gradient(circle at 50% 42%, rgba(220,38,38,0.18), transparent 62%),
        linear-gradient(rgba(148,163,184,0.06) 1px, transparent 1px),
        linear-gradient(90deg, rgba(148,163,184,0.06) 1px, transparent 1px);
      background-size: 100% 100%, 64px 64px, 64px 64px;
    }
    .vignette {
      position: absolute; inset: 0; pointer-events: none;
      background: radial-gradient(circle at center, transparent 48%, rgba(0,0,0,0.82) 100%);
    }
  `;

  if (sceneId === 'ae_cold_open_hud') {
    return `<!doctype html><html><head><style>${sharedCss}
      .center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 22px; }
      .clock { font-size: 158px; font-weight: 900; letter-spacing: 6px; color: #ef4444; text-shadow: 0 0 60px rgba(239,68,68,0.65); }
      .headline { font-size: 62px; font-weight: 900; letter-spacing: 2px; color: #ffffff; text-transform: uppercase; background: rgba(220,38,38,0.22); border: 2px solid rgba(239,68,68,0.6); padding: 14px 36px; border-radius: 12px; }
      .stat-bar { display: flex; gap: 36px; margin-top: 18px; }
      .stat { background: rgba(15,23,42,0.86); border: 1.5px solid rgba(255,255,255,0.16); padding: 20px 36px; border-radius: 14px; text-align: center; }
      .stat-num { font-size: 56px; font-weight: 900; color: #fde047; }
      .stat-lbl { font-size: 21px; font-weight: 700; color: #cbd5e1; letter-spacing: 2px; margin-top: 4px; }
    </style></head><body>
      <div class="grid-bg" id="grid"></div>
      <div class="center" id="cam">
        <div class="clock" id="clk">02:00 AM</div>
        <div class="headline" id="hd">SIRF EK VIDEO DEKHNI THI...</div>
        <div class="stat-bar" id="bars">
          <div class="stat"><div class="stat-num" id="s1">1</div><div class="stat-lbl">VIDEO CHUNI</div></div>
          <div class="stat"><div class="stat-num" id="s2" style="color:#ef4444;">22</div><div class="stat-lbl">AI NE CHALAYIN</div></div>
          <div class="stat"><div class="stat-num" id="s3">70%</div><div class="stat-lbl">AUTOPLAY CONTROL</div></div>
        </div>
      </div>
      <div class="vignette"></div>
      <script>
        const easeOut = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(1, dur);
          document.getElementById('grid').style.transform = 'scale(' + (1 + p*0.08) + ')';
          const camScale = 0.94 + easeOut(Math.min(1, p * 2.5)) * 0.10 + (p > 0.65 ? (p - 0.65) * 0.28 : 0);
          document.getElementById('cam').style.transform = 'scale(' + camScale.toFixed(4) + ')';
          const mins = Math.floor(easeOut(Math.min(1, p * 1.4)) * 120);
          const hh = String(2 + Math.floor(mins / 60)).padStart(2, '0');
          const mm = String(mins % 60).padStart(2, '0');
          document.getElementById('clk').textContent = hh + ':' + mm + ' AM';
          document.getElementById('hd').textContent = p < 0.48 ? 'SIRF EK VIDEO DEKHNI THI...' : 'SUBAH KE 4:00 BAJ GAYE!';
          document.getElementById('s2').textContent = String(Math.max(1, Math.round(easeOut(Math.min(1, p * 1.5)) * 22)));
          document.getElementById('s3').textContent = Math.round(easeOut(Math.min(1, p * 1.3)) * 70) + '%';
          document.getElementById('bars').style.opacity = String(easeOut(Math.min(1, p * 3.2)));
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_paper_2012_shift' || sceneId === 'ae_brain_2016_paper') {
    const is2012 = sceneId === 'ae_paper_2012_shift';
    return `<!doctype html><html><head><style>${sharedCss}
      .stage { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; perspective: 1400px; }
      .doc {
        width: 1220px; background: #faf5e8; color: #111827; padding: 62px 72px 118px;
        border-radius: 8px; box-shadow: 0 40px 100px rgba(0,0,0,0.82);
        border-top: 12px solid #dc2626; position: relative; transform-origin: center center;
      }
      .kicker { font-size: 22px; font-weight: 900; letter-spacing: 3px; color: #dc2626; margin-bottom: 16px; }
      .title { font-size: 46px; font-weight: 900; line-height: 1.18; color: #0f172a; margin-bottom: 26px; }
      .para { font-size: 31px; line-height: 1.6; color: #1e293b; font-weight: 600; position: relative; }
      .hl-txt {
        font-weight: 900; color: #090d16; padding: 3px 8px; border-radius: 4px;
        background-image: linear-gradient(90deg, rgba(255, 235, 59, 0.88) 100%, transparent 100%);
        background-repeat: no-repeat;
        background-size: var(--hlw, 0%) 100%;
        -webkit-box-decoration-break: clone;
        box-decoration-break: clone;
      }
      .stamp {
        position: absolute; right: 48px; bottom: 26px; border: 5px solid #dc2626;
        color: #dc2626; font-size: 26px; font-weight: 900; padding: 9px 22px;
        letter-spacing: 3px; transform: rotate(-7deg); opacity: 0;
      }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="stage">
        <div class="doc" id="doc">
          <div class="kicker">${is2012 ? 'YOUTUBE INTERNAL SHIFT · OCTOBER 2012' : 'GOOGLE BRAIN RESEARCH PAPER · 2016'}</div>
          <div class="title">${is2012 ? 'CLICKS KHATAM — WATCH TIME BADSHAH!' : 'DEEP NEURAL NETWORKS FOR YOUTUBE'}</div>
          <div class="para">
            ${
              is2012
                ? 'YouTube ne official system badal kar faisla kiya ke <span class="hl-txt" id="hl1">CLICKS KI JAGAH TOTAL WATCH TIME</span> ko algorithm ka sabse bada signal banaya jayega — taake har user zyada der screen par rahe.'
                : 'Google Brain AI team ne saaf likha ke video rank karne ka asli maqsad <span class="hl-txt" id="hl1">EXPECTED WATCH TIME MAXIMIZE KARNA</span> hai — yani wahi video chalegi jo user ko agle video par hold rakh sake.'
            }
          </div>
          <div class="stamp" id="stmp">${is2012 ? 'CONFIRMED CHANGE' : 'AI PROOF VERIFIED'}</div>
        </div>
      </div>
      <div class="vignette"></div>
      <script>
        const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(1, dur);
          const enter = ease(Math.min(1, p * 4.5));
          const rotY = -9 + p * 6;
          const rotX = 5 - p * 3;
          const sc = 0.88 + enter * 0.14 + p * 0.09;
          document.getElementById('doc').style.transform =
            'rotateY(' + rotY.toFixed(2) + 'deg) rotateX(' + rotX.toFixed(2) + 'deg) scale(' + sc.toFixed(4) + ')';
          const hlP = ease(Math.max(0, Math.min(1, (p - 0.22) * 2.2)));
          document.getElementById('hl1').style.setProperty('--hlw', (hlP * 100).toFixed(1) + '%');
          const stP = ease(Math.max(0, Math.min(1, (p - 0.58) * 4.0)));
          const st = document.getElementById('stmp');
          st.style.opacity = String(stP);
          st.style.transform = 'rotate(-7deg) scale(' + (1.45 - stP * 0.45).toFixed(3) + ')';
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_chart_clicks_vs_watch') {
    return `<!doctype html><html><head><style>${sharedCss}
      .wrap { position: absolute; inset: 80px 120px 140px 120px; display: flex; flex-direction: column; justify-content: space-between; }
      .hdr { display: flex; justify-content: space-between; align-items: flex-end; }
      .h1 { font-size: 54px; font-weight: 900; color: #fff; }
      .sub { font-size: 24px; color: #94a3b8; font-weight: 700; letter-spacing: 2px; }
      .big70 { font-size: 88px; font-weight: 900; color: #fde047; line-height: 1; }
      .chart-box { flex: 1; margin-top: 28px; background: rgba(15,23,42,0.72); border: 1.5px solid rgba(255,255,255,0.14); border-radius: 18px; padding: 32px; position: relative; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="wrap">
        <div class="hdr">
          <div>
            <div class="sub">2010 SE 2026 · ALGO SHIFT</div>
            <div class="h1">CLICKS VS <span style="color:#ef4444;">WATCH TIME</span></div>
          </div>
          <div style="text-align:right">
            <div class="big70" id="pct">0%</div>
            <div class="sub" style="color:#fde047;">AI WATCH TIME IMPACT</div>
          </div>
        </div>
        <div class="chart-box">
          <svg viewBox="0 0 1560 600" width="100%" height="100%">
            <line x1="80" y1="520" x2="1500" y2="520" stroke="#334155" stroke-width="3"/>
            <line x1="80" y1="120" x2="1500" y2="120" stroke="#1e293b" stroke-width="2" stroke-dasharray="10 10"/>
            <line x1="80" y1="320" x2="1500" y2="320" stroke="#1e293b" stroke-width="2" stroke-dasharray="10 10"/>
            <path id="pClicks" d="M 100 320 C 320 260, 480 230, 660 280 C 900 350, 1200 430, 1460 470" fill="none" stroke="#38bdf8" stroke-width="8" stroke-linecap="round"/>
            <path id="pWatch" d="M 100 480 C 340 460, 520 390, 680 310 C 920 195, 1180 110, 1460 65" fill="none" stroke="#ef4444" stroke-width="11" stroke-linecap="round"/>
            <circle id="dotW" cx="1460" cy="65" r="16" fill="#fde047" opacity="0"/>
            <text x="100" y="568" fill="#94a3b8" font-size="24" font-weight="700">2010</text>
            <text x="640" y="568" fill="#fde047" font-size="26" font-weight="900">2012 SHIFT</text>
            <text x="1410" y="568" fill="#94a3b8" font-size="24" font-weight="700">2026</text>
            <text x="1160" y="420" fill="#38bdf8" font-size="28" font-weight="800">SHORT CLICKBAIT</text>
            <text x="1120" y="135" fill="#ef4444" font-size="32" font-weight="900">WATCH TIME &amp; DOCS</text>
          </svg>
        </div>
      </div>
      <div class="vignette"></div>
      <script>
        const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        const pc = document.getElementById('pClicks'), pw = document.getElementById('pWatch');
        const lc = pc.getTotalLength(), lw = pw.getTotalLength();
        pc.style.strokeDasharray = lc; pw.style.strokeDasharray = lw;
        window.__setFrameTime = (t, dur) => {
          const p = ease(Math.min(1, (t / Math.max(1, dur)) * 1.25));
          pc.style.strokeDashoffset = (lc * (1 - p)).toFixed(1);
          pw.style.strokeDashoffset = (lw * (1 - p)).toFixed(1);
          document.getElementById('pct').textContent = Math.round(p * 70) + '%';
          document.getElementById('dotW').setAttribute('opacity', p > 0.92 ? '1' : '0');
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_rabbit_hole_web') {
    return `<!doctype html><html><head><style>${sharedCss}
      .hdr { position: absolute; top: 56px; left: 96px; font-size: 46px; font-weight: 900; }
      .hdr span { color: #ef4444; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="hdr">AUTOPLAY <span>RABBIT HOLE</span> · 1 CLICK SE 27 VIDEOS</div>
      <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;" width="1920" height="1080">
        <g id="edges" stroke="#ef4444" stroke-width="5" opacity="0.72"></g>
        <g id="nodes"></g>
      </svg>
      <div class="vignette"></div>
      <script>
        const nodes = [
          { x: 260, y: 540, r: 44, lbl: '1 VIDEO', c: '#38bdf8', lvl: 0 },
          { x: 660, y: 310, r: 34, lbl: 'NEXT', c: '#fde047', lvl: 1, p: 0 },
          { x: 660, y: 540, r: 34, lbl: 'SHOCK', c: '#fde047', lvl: 1, p: 0 },
          { x: 660, y: 780, r: 34, lbl: 'DRAMA', c: '#fde047', lvl: 1, p: 0 },
          { x: 1140, y: 180, r: 28, lbl: 'CLIP', c: '#ef4444', lvl: 2, p: 1 },
          { x: 1140, y: 340, r: 28, lbl: 'HOOK', c: '#ef4444', lvl: 2, p: 1 },
          { x: 1140, y: 470, r: 28, lbl: 'RAGE', c: '#ef4444', lvl: 2, p: 2 },
          { x: 1140, y: 610, r: 28, lbl: 'MYTH', c: '#ef4444', lvl: 2, p: 2 },
          { x: 1140, y: 740, r: 28, lbl: 'FEAR', c: '#ef4444', lvl: 2, p: 3 },
          { x: 1140, y: 900, r: 28, lbl: 'LOOP', c: '#ef4444', lvl: 2, p: 3 },
          { x: 1580, y: 240, r: 38, lbl: '2 HRS', c: '#dc2626', lvl: 3, p: 5 },
          { x: 1580, y: 540, r: 38, lbl: '3 HRS', c: '#dc2626', lvl: 3, p: 6 },
          { x: 1580, y: 820, r: 38, lbl: '4 AM!', c: '#dc2626', lvl: 3, p: 8 },
        ];
        const eGrp = document.getElementById('edges'), nGrp = document.getElementById('nodes');
        const edgeEls = [], nodeEls = [];
        nodes.forEach((n) => {
          if (n.p !== undefined) {
            const par = nodes[n.p];
            const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            ln.setAttribute('x1', par.x); ln.setAttribute('y1', par.y);
            ln.setAttribute('x2', n.x); ln.setAttribute('y2', n.y);
            const len = Math.hypot(n.x - par.x, n.y - par.y);
            ln.style.strokeDasharray = len; ln.dataset.len = len; ln.dataset.lvl = n.lvl;
            eGrp.appendChild(ln); edgeEls.push(ln);
          }
          const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
          const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          c.setAttribute('cx', n.x); c.setAttribute('cy', n.y); c.setAttribute('r', n.r);
          c.setAttribute('fill', '#0f172a'); c.setAttribute('stroke', n.c); c.setAttribute('stroke-width', '5');
          const tx = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          tx.setAttribute('x', n.x); tx.setAttribute('y', n.y + 8); tx.setAttribute('text-anchor', 'middle');
          tx.setAttribute('fill', '#fff'); tx.setAttribute('font-size', '20'); tx.setAttribute('font-weight', '900');
          tx.textContent = n.lbl;
          g.appendChild(c); g.appendChild(tx); g.dataset.lvl = n.lvl;
          nGrp.appendChild(g); nodeEls.push(g);
        });
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(1, dur);
          edgeEls.forEach(ln => {
            const lvl = Number(ln.dataset.lvl);
            const lp = Math.max(0, Math.min(1, (p - (lvl - 1) * 0.24) * 3.5));
            ln.style.strokeDashoffset = (Number(ln.dataset.len) * (1 - lp)).toFixed(1);
          });
          nodeEls.forEach(g => {
            const lvl = Number(g.dataset.lvl);
            const np = Math.max(0, Math.min(1, (p - lvl * 0.21) * 4));
            g.style.opacity = String(np);
          });
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_world_map_zoom') {
    return `<!doctype html><html><head><style>${sharedCss}
      .hud { position: absolute; top: 38px; left: 96px; z-index: 4; }
      .k { font-size: 22px; font-weight: 800; color: #fde047; letter-spacing: 3px; }
      .h { font-size: 54px; font-weight: 900; margin-top: 6px; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="hud">
        <div class="k">SILICON VALLEY SE SOUTH ASIA TAK</div>
        <div class="h">50 CRORE+ <span style="color:#ef4444;">ACTIVE USERS</span></div>
      </div>
      <div id="mapWrap" style="position:absolute;inset:0;transform-origin:1280px 550px;">
        <svg viewBox="0 0 1920 1080" width="1920" height="1080">
          <path d="M220,240 L520,210 L580,390 L460,490 L330,470 L210,360 Z" fill="#1e293b" stroke="#334155" stroke-width="3"/>
          <path d="M460,520 L610,560 L570,840 L450,860 L410,680 Z" fill="#1e293b" stroke="#334155" stroke-width="3"/>
          <path d="M840,210 L1080,190 L1100,370 L860,390 Z" fill="#1e293b" stroke="#334155" stroke-width="3"/>
          <path d="M860,410 L1090,420 L1110,770 L940,810 L830,610 Z" fill="#1e293b" stroke="#334155" stroke-width="3"/>
          <path d="M1110,220 L1650,210 L1690,510 L1460,570 L1240,560 L1120,410 Z" fill="#1e293b" stroke="#334155" stroke-width="3"/>
          <path d="M1230,440 L1370,440 L1340,620 L1250,590 Z" fill="#dc2626" opacity="0.48" stroke="#ef4444" stroke-width="3"/>
          <path id="arc" d="M 300 340 Q 820 120 1295 505" fill="none" stroke="#fde047" stroke-width="6" stroke-dasharray="16 10"/>
          <circle cx="300" cy="340" r="14" fill="#38bdf8"/>
          <text x="300" y="388" fill="#38bdf8" font-size="22" font-weight="800" text-anchor="middle">YOUTUBE HQ</text>
          <circle id="pulse" cx="1295" cy="505" r="24" fill="none" stroke="#ef4444" stroke-width="5"/>
          <circle cx="1295" cy="505" r="14" fill="#ef4444"/>
          <text x="1295" y="562" fill="#fff" font-size="26" font-weight="900" text-anchor="middle">PAKISTAN &amp; INDIA · 460M+</text>
        </svg>
      </div>
      <div class="vignette"></div>
      <script>
        const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        const arc = document.getElementById('arc'), len = arc.getTotalLength();
        arc.style.strokeDasharray = len;
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(1, dur);
          const zp = ease(Math.max(0, Math.min(1, p * 1.15)));
          document.getElementById('mapWrap').style.transform = 'scale(' + (1 + zp * 0.58).toFixed(4) + ')';
          arc.style.strokeDashoffset = (len * (1 - zp)).toFixed(1);
          const pr = 20 + ((t * 45) % 60);
          const po = 1 - ((t * 45) % 60) / 60;
          const pls = document.getElementById('pulse');
          pls.setAttribute('r', pr.toFixed(1));
          pls.setAttribute('opacity', po.toFixed(2));
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_shorts_dopamine_loop') {
    return `<!doctype html><html><head><style>${sharedCss}
      .row { position: absolute; inset: 0 0 90px 0; display: flex; align-items: center; justify-content: center; gap: 110px; }
      .phone {
        width: 390px; height: 700px; border-radius: 42px; border: 8px solid #334155;
        background: linear-gradient(180deg, #111827, #1f0a10); position: relative;
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 22px;
        box-shadow: 0 30px 90px rgba(239,68,68,0.35);
      }
      .play { width: 120px; height: 84px; background: #ef4444; border-radius: 22px; display: flex; align-items: center; justify-content: center; font-size: 46px; font-weight: 900; }
      .info { max-width: 660px; }
      .k { font-size: 24px; font-weight: 800; letter-spacing: 3px; color: #ef4444; }
      .h { font-size: 68px; font-weight: 900; line-height: 1.12; margin: 14px 0 28px; }
      .meter { font-size: 86px; font-weight: 900; color: #fde047; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="row">
        <div class="phone" id="ph">
          <div class="play">▶</div>
          <div style="font-size:30px;font-weight:900;letter-spacing:2px;">SHORTS LOOP</div>
          <div id="swipes" style="font-size:22px;color:#fde047;font-weight:800;">SWIPE #1</div>
        </div>
        <div class="info">
          <div class="k">DOPAMINE FEEDBACK TRAP</div>
          <div class="h">15 SECOND SE <span style="color:#ef4444;">3 GHANTE GAYAB</span></div>
          <div class="meter" id="mins">15 SEC</div>
        </div>
      </div>
      <div class="vignette"></div>
      <script>
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(1, dur);
          const sw = 1 + Math.floor(p * 42);
          const mn = Math.round(1 + p * 179);
          document.getElementById('swipes').textContent = 'SWIPE #' + sw;
          document.getElementById('mins').textContent = p < 0.25 ? '15 SEC' : mn + ' MIN LOST';
          document.getElementById('ph').style.transform = 'translateY(' + Math.sin(t * 5) * 8 + 'px) scale(' + (0.96 + p * 0.08).toFixed(3) + ')';
        };
      </script>
    </body></html>`;
  }

  // ae_retention_cliff_playbook
  return `<!doctype html><html><head><style>${sharedCss}
    .wrap { position: absolute; inset: 54px 110px 150px 110px; display: flex; flex-direction: column; justify-content: space-between; }
    .h1 { font-size: 50px; font-weight: 900; }
    .pills { display: flex; gap: 28px; margin-top: 18px; }
    .pill { flex: 1; background: rgba(15,23,42,0.88); border: 2px solid #ef4444; border-radius: 14px; padding: 18px 24px; }
    .pt { font-size: 25px; font-weight: 900; color: #fde047; }
    .pd { font-size: 19px; color: #cbd5e1; margin-top: 6px; font-weight: 600; }
  </style></head><body>
    <div class="grid-bg"></div>
    <div class="wrap">
      <div>
        <div style="font-size:21px;font-weight:800;color:#fde047;letter-spacing:3px;">1K CHANNELS KE LIYE INSIDER BLUEPRINT</div>
        <div class="h1">30-SECOND <span style="color:#ef4444;">RETENTION CLIFF</span></div>
      </div>
      <div style="flex:1;margin-top:16px;background:rgba(15,23,42,0.72);border:1.5px solid rgba(255,255,255,0.14);border-radius:16px;padding:20px;">
        <svg viewBox="0 0 1560 440" width="100%" height="100%">
          <rect x="70" y="30" width="230" height="360" fill="rgba(239,68,68,0.14)" stroke="#ef4444" stroke-dasharray="8 8"/>
          <text x="185" y="68" fill="#ef4444" font-size="22" font-weight="900" text-anchor="middle">FIRST 30 SEC</text>
          <path id="pBad" d="M 70 80 Q 170 290 310 340 L 1480 370" fill="none" stroke="#ef4444" stroke-width="9" stroke-linecap="round"/>
          <path id="pGood" d="M 70 80 Q 250 135 550 155 T 1480 185" fill="none" stroke="#22c55e" stroke-width="10" stroke-linecap="round"/>
          <text x="1150" y="160" fill="#22c55e" font-size="26" font-weight="900">VIRAL VIDEO RETENTION</text>
          <text x="1150" y="345" fill="#ef4444" font-size="26" font-weight="900">DEAD VIDEO (CLIFF DROP)</text>
        </svg>
      </div>
      <div class="pills">
        <div class="pill" id="pl1"><div class="pt">1. 30S HOOK</div><div class="pd">No Intro Logo · Seedha Suspense</div></div>
        <div class="pill" id="pl2"><div class="pt">2. PATTERN CUTS</div><div class="pd">Har 3 Sec Naya Visual + SFX</div></div>
        <div class="pill" id="pl3"><div class="pt">3. SESSION TIME</div><div class="pd">Viewer Ko Agli Video Par Bhejein</div></div>
      </div>
    </div>
    <div class="vignette"></div>
    <script>
      const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
      const pb = document.getElementById('pBad'), pg = document.getElementById('pGood');
      const lb = pb.getTotalLength(), lg = pg.getTotalLength();
      pb.style.strokeDasharray = lb; pg.style.strokeDasharray = lg;
      window.__setFrameTime = (t, dur) => {
        const p = t / Math.max(1, dur);
        const gp = ease(Math.min(1, p * 1.35));
        pb.style.strokeDashoffset = (lb * (1 - gp)).toFixed(1);
        pg.style.strokeDashoffset = (lg * (1 - gp)).toFixed(1);
        ['pl1','pl2','pl3'].forEach((id, idx) => {
          const pp = ease(Math.max(0, Math.min(1, (p - (0.35 + idx * 0.16)) * 4)));
          const el = document.getElementById(id);
          el.style.opacity = String(pp);
          el.style.transform = 'translateY(' + ((1 - pp) * 28).toFixed(1) + 'px)';
        });
      };
    </script>
  </body></html>`;
}

async function renderAeMotionClip(params: {
  browser: Browser;
  sceneId: AeSceneId;
  exactFrames: number;
  assPath: string;
  outMp4: string;
}): Promise<void> {
  const { browser, sceneId, exactFrames, assPath, outMp4 } = params;
  const durSec = exactFrames / FPS;
  const assContent = await fs.readFile(assPath, 'utf8');
  const aeCacheDir = path.resolve(process.cwd(), '.work', '.yt_ae_cache');
  await fs.mkdir(aeCacheDir, { recursive: true });
  const cacheKey = crypto
    .createHash('sha1')
    .update(`v4|${sceneId}|${exactFrames}|${assContent}`)
    .digest('hex');
  const cachedMp4 = path.join(aeCacheDir, `${sceneId}_${cacheKey}.mp4`);

  if (fsSync.existsSync(cachedMp4) && fsSync.statSync(cachedMp4).size > 40_000) {
    await fs.copyFile(cachedMp4, outMp4);
    return;
  }

  const sceneHtml = buildAeSceneHtml(sceneId).replace(
    'html, body {',
    'html { zoom: 0.6666667; } html, body {'
  );

  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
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
        `scale=${W}:${H}:flags=lanczos,setsar=1,subtitles='${escapedAss}',format=yuv420p`,
        '-frames:v',
        String(exactFrames),
        '-an',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '25',
        '-maxrate',
        '460k',
        '-bufsize',
        '920k',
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
        else reject(new Error(`AE pipe ffmpeg failed (${code}): ${stderr.slice(-400)}`));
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
            const shot = await page.screenshot({ type: 'jpeg', quality: 84 });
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
    await fs.copyFile(outMp4, cachedMp4).catch(() => {});
  } finally {
    await page.close().catch(() => {});
  }
}

async function renderMontageClip(params: {
  shots: Array<{ key: MediaVisualKey; zoomMode: 'in' | 'out' | 'crash'; startSec?: number }>;
  exactFrames: number;
  assets: PreparedAssets;
  assPath: string;
  outMp4: string;
}): Promise<void> {
  const { shots, exactFrames, assets, assPath, outMp4 } = params;
  const assContent = await fs.readFile(assPath, 'utf8');
  const cutsCacheDir = path.resolve(process.cwd(), '.work', '.yt_cuts_cache');
  await fs.mkdir(cutsCacheDir, { recursive: true });
  const cacheKey = crypto
    .createHash('sha1')
    .update(`montage_v1|${JSON.stringify(shots)}|${exactFrames}|${assContent}`)
    .digest('hex');
  const cachedMp4 = path.join(cutsCacheDir, `m_${cacheKey}.mp4`);
  if (fsSync.existsSync(cachedMp4) && fsSync.statSync(cachedMp4).size > 30_000) {
    await fs.copyFile(cachedMp4, outMp4);
    return;
  }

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
      const speedX = shot.zoomMode === 'crash' ? 12 : 4;
      const panExpr =
        shot.zoomMode === 'out'
          ? `scale=2140:1204:force_original_aspect_ratio=increase,crop=2140:1204,crop=w=1920:h=1080:x='110-(n*${speedX})':y='62-(n*2)'`
          : `scale=2140:1204:force_original_aspect_ratio=increase,crop=2140:1204,crop=w=1920:h=1080:x='min(210,n*${speedX})':y='min(120,n*2)'`;
      chains.push(
        `[${idx}:v]fps=${FPS},${panExpr},setsar=1,eq=contrast=1.08:saturation=0.90:brightness=-0.03,vignette=PI/4.5,trim=0:${sec.toFixed(3)},setpts=PTS-STARTPTS[s${idx}]`
      );
    } else {
      const ss = shot.startSec ?? 0;
      inputs.push('-stream_loop', '-1', '-ss', ss.toFixed(2), '-i', src);
      const cropFx =
        shot.zoomMode === 'crash'
          ? `scale=2060:1158:force_original_aspect_ratio=increase,crop=1920:1080:x='min(130,n*6)':y='min(70,n*3)'`
          : `scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080`;
      chains.push(
        `[${idx}:v]fps=${FPS},${cropFx},setsar=1,eq=contrast=1.08:saturation=0.88:brightness=-0.04,vignette=PI/4.5,trim=0:${sec.toFixed(3)},setpts=PTS-STARTPTS[s${idx}]`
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
      '25',
      '-maxrate',
      '460k',
      '-bufsize',
      '920k',
      '-video_track_timescale',
      '24000',
      outMp4,
    ],
    180000
  );
  await fs.copyFile(outMp4, cachedMp4).catch(() => {});
}

async function renderKineticBadgePng(params: {
  page: Page;
  badge: { top: string; main: string; accent: string };
  outPng: string;
}): Promise<void> {
  const { page, badge, outPng } = params;
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  await page.setViewportSize({ width: 700, height: 280 });
  await page.setContent(
    `<!doctype html><html><head><style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body { width: 700px; height: 280px; background: transparent; overflow: hidden; font-family: 'Montserrat', 'Noto Sans', Arial, sans-serif; display: flex; align-items: center; justify-content: center; }
      .card {
        width: 660px; height: 244px; border-radius: 18px;
        background: rgba(7, 10, 18, 0.84);
        border: 1.5px solid rgba(255,255,255,0.16);
        border-left: 12px solid #ef4444;
        padding: 28px 34px; display: flex; flex-direction: column; justify-content: center; gap: 10px;
        box-shadow: 0 22px 50px rgba(0,0,0,0.68);
      }
      .top { font-size: 22px; font-weight: 900; letter-spacing: 3px; color: #fde047; }
      .main { font-size: 48px; font-weight: 900; line-height: 1.05; color: #ffffff; letter-spacing: -0.5px; }
      .acc { font-size: 24px; font-weight: 800; letter-spacing: 2px; color: #94a3b8; }
    </style></head><body>
      <div class="card">
        <div class="top">${esc(badge.top)}</div>
        <div class="main">${esc(badge.main)}</div>
        <div class="acc">${esc(badge.accent)}</div>
      </div>
    </body></html>`,
    { waitUntil: 'load' }
  );
  await page.screenshot({ path: outPng, type: 'png', omitBackground: true });
}

async function renderStudioHostClip(params: {
  beat: BeatSpec;
  exactFrames: number;
  assets: PreparedAssets;
  badgePngPath?: string;
  assPath: string;
  outMp4: string;
}): Promise<void> {
  const { beat, exactFrames, assets, badgePngPath, assPath, outMp4 } = params;
  const assContent = await fs.readFile(assPath, 'utf8');
  const cutsCacheDir = path.resolve(process.cwd(), '.work', '.yt_cuts_cache');
  await fs.mkdir(cutsCacheDir, { recursive: true });
  const cacheKey = crypto
    .createHash('sha1')
    .update(`host_v1|${beat.id}|${beat.hostPose || 'explain'}|${JSON.stringify(beat.kineticBadge || null)}|${exactFrames}|${assContent}`)
    .digest('hex');
  const cachedMp4 = path.join(cutsCacheDir, `h_${cacheKey}.mp4`);
  if (fsSync.existsSync(cachedMp4) && fsSync.statSync(cachedMp4).size > 30_000) {
    await fs.copyFile(cachedMp4, outMp4);
    return;
  }

  const pose = beat.hostPose || 'explain';
  const hostPng = assets.hostAnchor[pose];
  const durSec = exactFrames / FPS;
  const badgePng = badgePngPath || '';

  const escapedAss = assPath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
  const inputs = [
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
    hostPng,
  ];

  let fc =
    `[0:v]fps=${FPS},crop=w=1920:h=1080:x='min(150,n*0.4)':y='min(80,n*0.2)',setsar=1,vignette=PI/4[bg];` +
    `[1:v]fps=${FPS},setsar=1[host];` +
    `[bg][host]overlay=x=120:y='148+sin(n*0.09)*6':shortest=1[sh]`;

  if (badgePng) {
    inputs.push('-loop', '1', '-t', (durSec + 0.5).toFixed(2), '-i', badgePng);
    fc +=
      `;[2:v]fps=${FPS},setsar=1[bd];` +
      `[sh][bd]overlay=x='if(lt(t,0.35),1920-(1920-1080)*t/0.35,if(gt(t,${Math.max(1.2, durSec - 0.5).toFixed(2)}),1920,1080))':y=280:shortest=1,setsar=1,subtitles='${escapedAss}',format=yuv420p[outv]`;
  } else {
    fc += `;[sh]setsar=1,subtitles='${escapedAss}',format=yuv420p[outv]`;
  }

  await runCmd(
    'ffmpeg',
    [
      '-y',
      '-threads',
      '2',
      ...inputs,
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
      '25',
      '-maxrate',
      '460k',
      '-bufsize',
      '920k',
      '-video_track_timescale',
      '24000',
      outMp4,
    ],
    180000
  );
  await fs.copyFile(outMp4, cachedMp4).catch(() => {});
}

async function renderHighCtrThumbnail(params: {
  browser: Browser;
  cinematicBg: string;
  outPath: string;
}): Promise<void> {
  const { browser, cinematicBg, outPath } = params;
  const bgUri = `data:image/jpeg;base64,${(await fs.readFile(cinematicBg)).toString('base64')}`;

  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  try {
    await page.setContent(
      `<!doctype html><html><head><style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { width: 1920px; height: 1080px; overflow: hidden; background: #04060b; font-family: 'Montserrat', 'Arial Black', Arial, sans-serif; }
        .bg {
          position: absolute; inset: 0;
          background: url('${bgUri}') center center / cover no-repeat;
          filter: contrast(1.06) saturate(1.08);
        }
        .vig {
          position: absolute; inset: 0;
          background:
            radial-gradient(ellipse at 74% 18%, rgba(4,7,14,0.68) 0%, rgba(4,7,14,0.0) 58%),
            linear-gradient(180deg, rgba(4,7,14,0.52) 0%, rgba(4,7,14,0.0) 34%, rgba(4,7,14,0.0) 76%, rgba(4,7,14,0.65) 100%);
        }
        .text-col {
          position: absolute;
          right: 68px;
          top: 52px;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          text-align: right;
        }
        .eyebrow {
          display: inline-block;
          background: linear-gradient(90deg, #dc2626, #991b1b);
          color: #ffffff;
          font-size: 27px;
          font-weight: 900;
          letter-spacing: 3.5px;
          padding: 10px 24px;
          border-radius: 6px;
          border: 1.5px solid rgba(254, 240, 138, 0.45);
          box-shadow: 0 10px 30px rgba(220, 38, 38, 0.55);
          margin-bottom: 18px;
        }
        .w1 {
          font-size: 112px;
          font-weight: 900;
          color: #ffffff;
          line-height: 0.94;
          letter-spacing: -2px;
          text-shadow: 0 10px 28px rgba(0,0,0,0.95), 0 3px 0 #0f172a;
        }
        .w2 {
          font-size: 156px;
          font-weight: 900;
          line-height: 0.92;
          letter-spacing: -3px;
          background: linear-gradient(180deg, #fef08a 10%, #facc15 55%, #f97316 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          filter: drop-shadow(0 8px 0 #7f1d1d) drop-shadow(0 18px 38px rgba(239,68,68,0.68));
          margin-top: 6px;
        }
        .sub {
          margin-top: 12px;
          font-size: 32px;
          font-weight: 800;
          letter-spacing: 2.5px;
          color: #e2e8f0;
          text-shadow: 0 4px 16px rgba(0,0,0,0.95);
        }
        .brand {
          position: absolute;
          right: 68px;
          bottom: 44px;
          font-size: 23px;
          font-weight: 900;
          letter-spacing: 3.5px;
          color: #f8fafc;
          background: rgba(6, 10, 18, 0.82);
          border: 1.5px solid rgba(255,255,255,0.22);
          border-left: 5px solid #ef4444;
          padding: 10px 22px;
          border-radius: 6px;
          box-shadow: 0 10px 26px rgba(0,0,0,0.75);
        }
      </style></head><body>
        <div class="bg"></div>
        <div class="vig"></div>
        <div class="text-col">
          <div class="eyebrow">70% AI CONTROL · EXPOSED</div>
          <div class="w1">WATCH TIME</div>
          <div class="w2">TRAP?!</div>
          <div class="sub">KYUN BADHAYA GAYA?</div>
        </div>
        <div class="brand">MR MEER OFFICIAL</div>
      </body></html>`,
      { waitUntil: 'load' }
    );
    await page.screenshot({ path: outPath, type: 'jpeg', quality: 94 });
  } finally {
    await page.close();
  }
}

export async function produceYoutubeAlgoLandscape(params: {
  job: ProductionJob;
  outputDir: string;
  workDir: string;
  updateJob: (progress: number, stage: string, message?: string) => void;
}): Promise<{ videoUrl: string; thumbnailUrl: string; downloadName: string; probe: ProductionJob['probe'] }> {
  const { job, outputDir, updateJob } = params;
  const workDir = `/tmp/mrmeer_ytalgo_${job.id}`;
  await fs.mkdir(workDir, { recursive: true });

  const browser = await chromium.launch({
    executablePath: '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });

  try {
    const completedSteps: string[] = [];
    const pushCheckpoint = async (
      status: 'running' | 'completed' | 'failed',
      progress: number,
      stage: string,
      nextStep: string,
      extra?: { videoUrl?: string; thumbnailUrl?: string; downloadName?: string; durationSec?: number }
    ) => {
      await saveProjectCheckpoint({
        jobId: job.id,
        topic: job.title,
        categoryName: job.categoryName,
        format: '16:9',
        targetDurationLabel: '8–9.5 minutes',
        routeEndpoint: '/api/render-youtube-algo-landscape',
        status,
        progress,
        stage,
        completedSteps: [...completedSteps],
        nextStep,
        beatCount: DOCUMENTARY_BEATS.length,
        completedBeats: [],
        workDir,
        seoPack: YOUTUBE_ALGO_SEO_PACK,
        ...extra,
        updatedAt: new Date().toISOString(),
      });
    };

    updateJob(6, 'Assets', 'Preparing 6 bespoke AI cinema scenes, verified HD B-roll clips & Masked Anime Host...');
    const assets = await prepareAssets(workDir);
    completedSteps.push('assets_verified');

    updateJob(12, 'Natural Male Voice', `Synthesizing ${DOCUMENTARY_BEATS.length} beats in natural adult Pakistani male voice (Gemini Charon)...`);
    const rawWavs = new Array<string>(DOCUMENTARY_BEATS.length);
    const rawDurs = new Array<number>(DOCUMENTARY_BEATS.length);

    for (let i = 0; i < DOCUMENTARY_BEATS.length; i++) {
      const { buf: wavBuf, fromCache } = await synthesizeUniformBaritoneWav(DOCUMENTARY_BEATS[i].text);
      const rawPath = path.join(workDir, `vo_raw_${String(i).padStart(2, '0')}.wav`);
      await fs.writeFile(rawPath, wavBuf);
      rawWavs[i] = rawPath;
      rawDurs[i] = (await probeMedia(rawPath)).durationSec;
      const pct = 12 + Math.round(((i + 1) / DOCUMENTARY_BEATS.length) * 18);
      if ((i + 1) % 3 === 0 || i === DOCUMENTARY_BEATS.length - 1) {
        updateJob(pct, 'Natural Male Voice', `Natural male voice beats ${i + 1}/${DOCUMENTARY_BEATS.length} ready`);
      }
      if (!fromCache && i < DOCUMENTARY_BEATS.length - 1) {
        await new Promise((r) => setTimeout(r, 450));
      }
    }
    completedSteps.push('voice_ready');

    const chapterPauseSec = 0.55;
    const beatPauseSec = 0.22;
    let estimatedGaps = 0.9;
    for (let i = 1; i < DOCUMENTARY_BEATS.length; i++) {
      estimatedGaps +=
        DOCUMENTARY_BEATS[i].chapter !== DOCUMENTARY_BEATS[i - 1].chapter ? chapterPauseSec : beatPauseSec;
    }
    const rawSum = rawDurs.reduce((a, b) => a + b, 0);
    const minVoice = 490 - estimatedGaps;
    const maxVoice = 550 - estimatedGaps;
    let tempo = 1.0;
    if (rawSum > maxVoice) tempo = Math.min(1.16, rawSum / maxVoice);
    else if (rawSum < minVoice) tempo = Math.max(0.95, rawSum / minVoice);

    const normWavs: string[] = [];
    const beatVoiceDurs: number[] = [];
    const cutExactFrames: number[] = [];
    const timings: Array<{ startSec: number; endSec: number; cutDurSec: number; beat: BeatSpec }> = [];
    let frameCursor = 0;

    for (let i = 0; i < DOCUMENTARY_BEATS.length; i++) {
      const nw = path.join(workDir, `vo_norm_${String(i).padStart(2, '0')}.wav`);
      if (Math.abs(tempo - 1.0) > 0.015) {
        await runCmd('ffmpeg', ['-y', '-threads', '2', '-i', rawWavs[i], '-af', `atempo=${tempo.toFixed(3)}`, '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', nw]);
      } else {
        await fs.copyFile(rawWavs[i], nw);
      }
      const dur = (await probeMedia(nw)).durationSec;
      normWavs.push(nw);
      beatVoiceDurs.push(dur);

      const nextBeat = DOCUMENTARY_BEATS[i + 1];
      const isLast = i === DOCUMENTARY_BEATS.length - 1;
      const isChapterTurn = nextBeat && nextBeat.chapter !== DOCUMENTARY_BEATS[i].chapter;
      const desiredSegDur = dur + (isLast ? 1.1 : isChapterTurn ? chapterPauseSec : beatPauseSec);
      const exactFrames = Math.max(24, Math.round(desiredSegDur * FPS));
      const exactCutDur = exactFrames / FPS;
      const startSec = frameCursor / FPS;

      cutExactFrames.push(exactFrames);
      timings.push({ startSec, endSec: startSec + dur, cutDurSec: exactCutDur, beat: DOCUMENTARY_BEATS[i] });
      frameCursor += exactFrames;
    }

    const contentDurSec = frameCursor / FPS;
    const thumbFrames = Math.max(3, Math.round(MR_MEER_LOCKED_SPEC.endPortraitThumbnailSec * FPS));
    const totalDurSec = contentDurSec + thumbFrames / FPS;

    updateJob(34, 'Audio Master', `Mastering ${totalDurSec.toFixed(1)}s (${(totalDurSec / 60).toFixed(2)}m) layered tension BGM + SFX + uniform male baritone...`);

    const voiceInputs = timings.map((t, idx) => ({ path: normWavs[idx], startSec: t.startSec, gain: 1.7 }));
    const sfxInputs: Array<{ path: string; startSec: number; gain: number }> = [];
    timings.forEach((t) => {
      if (t.beat.sfxOnStart) {
        sfxInputs.push({ path: assets.sfx[t.beat.sfxOnStart], startSec: Math.max(0, t.startSec - 0.12), gain: 0.72 });
      }
      if (t.beat.sfxMid) {
        sfxInputs.push({
          path: assets.sfx[t.beat.sfxMid],
          startSec: Math.max(0, t.startSec + Math.min(4.2, t.cutDurSec * 0.45)),
          gain: 0.62,
        });
      }
    });

    const voiceTrackWav = path.join(workDir, 'voice_track.wav');
    const sfxTrackWav = path.join(workDir, 'sfx_track.wav');
    const musicWav = path.join(workDir, 'doc_music.wav');
    const mixedAudioWav = path.join(workDir, 'final_mixed_audio.wav');

    await assembleStereoPcmTrack(voiceInputs, totalDurSec, voiceTrackWav);
    await assembleStereoPcmTrack(sfxInputs, totalDurSec, sfxTrackWav);
    await buildDocumentaryMusicBed({ mus188: assets.mus188, mus565: assets.mus565, mus615: assets.mus615, totalSec: totalDurSec, outWav: musicWav });

    await runCmd(
      'ffmpeg',
      [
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
      ],
      180000
    );
    completedSteps.push('audio_mastered');

    const safeSlug = `mr-meer-official-landscape-${job.id}`;
    const finalFilename = `${safeSlug}.mp4`;
    const thumbFilename = `${safeSlug}-thumb.jpg`;
    const finalOutPath = path.join(outputDir, finalFilename);
    const thumbOutPath = path.join(outputDir, thumbFilename);

    updateJob(40, 'High-CTR Thumbnail', 'Rendering photorealistic cinematic Left-Host YouTube Trap Thumbnail...');
    await renderHighCtrThumbnail({
      browser,
      cinematicBg: assets.cinematicThumbBg,
      outPath: thumbOutPath,
    });
    completedSteps.push('thumbnail_ready');
    await pushCheckpoint('running', 44, 'AE Motion & Montage', 'Rendering After-Effects style motion scenes & HD B-roll cuts');

    const cutsDir = path.join(workDir, 'cuts');
    await fs.mkdir(cutsDir, { recursive: true });
    const cutFiles = new Array<string>(timings.length);

    const assPaths = new Array<string>(timings.length);
    for (let i = 0; i < timings.length; i++) {
      const assPath = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.ass`);
      const assText = generateAssSubtitles(
        [
          {
            text: timings[i].beat.text,
            startSec: 0,
            endSec: Math.min(timings[i].cutDurSec - 0.05, beatVoiceDurs[i]),
          },
        ],
        W,
        H
      );
      await fs.writeFile(assPath, assText, 'utf8');
      assPaths[i] = assPath;
    }

    updateJob(44, 'AE Motion Graphics', 'Rendering 8 After-Effects style Chromium motion scenes @ 24fps...');

    // Sequential 1-worker Chromium AE rendering keeps CPU & RAM smooth so control plane never stalls
    const aeIndices = timings.map((_, i) => i).filter((i) => timings[i].beat.kind === 'ae_motion' && Boolean(timings[i].beat.aeScene));
    let aeDone = 0;
    for (const i of aeIndices) {
      const b = timings[i].beat;
      const outMp4 = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.mp4`);
      await renderAeMotionClip({
        browser,
        sceneId: b.aeScene!,
        exactFrames: cutExactFrames[i],
        assPath: assPaths[i],
        outMp4,
      });
      cutFiles[i] = outMp4;
      aeDone += 1;
      updateJob(
        44 + Math.round((aeDone / Math.max(1, aeIndices.length)) * 20),
        'AE Motion Graphics',
        `Rendered AE scene ${aeDone}/${aeIndices.length}: ${b.aeScene}`
      );
    }

    const badgePaths = new Map<string, string>();
    const badgePage = await browser.newPage({ viewport: { width: 700, height: 280 } });
    try {
      for (const b of DOCUMENTARY_BEATS) {
        if (b.kind === 'studio_host' && b.kineticBadge) {
          const bp = path.join(workDir, `badge_${b.id}.png`);
          await renderKineticBadgePng({ page: badgePage, badge: b.kineticBadge, outPng: bp });
          badgePaths.set(b.id, bp);
        }
      }
    } finally {
      await badgePage.close();
    }

    // Sequential FFmpeg compositing keeps system stable & responsive
    const ffmpegIndices = timings.map((_, i) => i).filter((i) => timings[i].beat.kind !== 'ae_motion');
    for (let k = 0; k < ffmpegIndices.length; k++) {
      const i = ffmpegIndices[k];
      const b = timings[i].beat;
      const outMp4 = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.mp4`);
      if (b.kind === 'montage' && b.montageShots) {
        await renderMontageClip({
          shots: b.montageShots,
          exactFrames: cutExactFrames[i],
          assets,
          assPath: assPaths[i],
          outMp4,
        });
      } else {
        await renderStudioHostClip({
          beat: b,
          exactFrames: cutExactFrames[i],
          assets,
          badgePngPath: badgePaths.get(b.id),
          assPath: assPaths[i],
          outMp4,
        });
      }
      cutFiles[i] = outMp4;
      const pct = 64 + Math.round(((k + 1) / Math.max(1, ffmpegIndices.length)) * 30);
      if ((k + 1) % 3 === 0 || k === ffmpegIndices.length - 1) {
        updateJob(pct, 'Compositing Montage & Host', `Composited ${k + 1}/${ffmpegIndices.length} cinema/host cuts`);
      }
    }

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
      `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${FPS},format=yuv420p`,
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

    updateJob(96, 'Final Mux', 'Muxing 1080p H.264 stream with mastered baritone voice & SFX...');
    const concatListPath = path.join(workDir, 'cuts_concat.txt');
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
        '96k',
        '-shortest',
        '-movflags',
        '+faststart',
        finalOutPath,
      ],
      120000
    );

    const probe = await probeMedia(finalOutPath);
    if (probe.videoCodec !== 'h264' || probe.audioCodec !== 'aac' || probe.durationSec < 460) {
      throw new Error(`FFprobe verification failed: ${JSON.stringify(probe)}`);
    }

    completedSteps.push('final_mp4_verified');
    await pushCheckpoint('completed', 100, 'Verified & Ready', 'Completed', {
      videoUrl: `/outputs/${finalFilename}`,
      thumbnailUrl: `/outputs/${thumbFilename}`,
      downloadName: finalFilename,
      durationSec: probe.durationSec,
    });

    updateJob(
      100,
      'Verified & Ready',
      `Rendered ${probe.durationSec.toFixed(1)}s (${(probe.durationSec / 60).toFixed(2)}m) 1920x1080 YouTube Algorithm Exposé (100% Consistent Baritone + AE Motion Graphics + Multi-Clip HD Montage + High-CTR Thumbnail).`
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
