import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import { synthesizeVoiceWav } from './gemini.ts';
import { generateAssSubtitles, probeMedia, runCmd } from './media.ts';
import { MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { ProductionJob } from './types.ts';

export const DEEPFAKE_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'AI Aur Deepfake Ka Agla Khatra! 2027 Tak Apni Hi Aawaz Par Yaqeen Nahi Rahega?!',
    'Sirf 3 Second Mein Aawaz Chori! AI Deepfake Scams Ka Asal Sach | Mr Meer Official',
    'Fake Video Call Par $25 Million Chori! 2027 Ki Sabse Badi AI Warning',
  ],
  description:
    'Zara ek second ke liye sochein... raat ke do baje aapko apni maa ya bhai ki aawaz mein ghabrayi hui phone call aaye, lekin woh aawaz unki nahi balki AI Deepfake ho! Aaj ki is special Mr Meer Official documentary mein hum jaanenge AI Voice Cloning aur Deepfake ka poora sach: sirf teen second ki audio se aapki aawaz kaise copy hoti hai, Hong Kong ki Arup company se live video call par pachees million dollar kaise chori hue, 2027 tak cameras aur videos par yaqeen kyun khatam hone wala hai, aur aap khud ko aur apni family ko is khatre se kaise bacha sakte hain!\n\nAapke khayal mein kya 2027 se pehle AI Deepfake voice cloning par sakht qanoon lagna chahiye? Comment mein zaroor batayein aur Mr Meer Official ko SUBSCRIBE karein!\n\nChannel: Mr Meer Official (@MRMEEROFFICIAL)\n\n#AIDeepfake #MrMeerOfficial #DeepfakeScam #2027AIWarning #RomanUrduDocumentary #CyberSecurityUrdu #FactsInRomanUrdu #AIKhatra',
  tags: 'mr meer official, ai deepfake khatra, deepfake 2027 urdu, voice cloning scam pakistan, dhruv rathee style documentary roman urdu, arup 25 million deepfake scam, apni aawaz par yaqeen, ai fake voice call scam, cyber security documentary roman urdu, technology facts urdu',
  hashtags: ['#AIDeepfake', '#MrMeerOfficial', '#2027Warning', '#VoiceCloning', '#RomanUrduDocumentary'],
  pinnedComment:
    'Kya aapke saath ya kisi jaanne wale ke saath kabhi fake AI call ya scam ki koshish hui hai? Aur kya aapne apni family ka Secret Code Word banaya hai? Comment mein zaroor batayein!',
};

type HostPoseKey = 'explain' | 'warning' | 'think';
type VisualMode = 'studio_host' | 'paper_highlight' | 'broll_pip';
type OverlayKey =
  | 'gfx_hook_phone'
  | 'gfx_arup_scam'
  | 'gfx_voice_clone'
  | 'gfx_growth_2027'
  | 'gfx_map_global'
  | 'gfx_newspaper_2027'
  | 'gfx_shield_rules'
  | 'gfx_question_cta';

type SfxKey =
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
  mode: VisualMode;
  hostPose: HostPoseKey;
  hostSide?: 'left' | 'right' | 'center';
  videoKey?: string;
  clipStartSec?: number;
  overlayKey?: OverlayKey;
  highlighterKey?: string;
  sfxOnStart?: SfxKey;
  sfxMid?: SfxKey;
}

interface DeepfakeAssets {
  mus188: string;
  mus565: string;
  mus615: string;
  sfx: Record<SfxKey, string>;
  videos: Record<string, string>;
  studioBg: string;
  cloneSplitImg: string;
  hostAnchor: Record<HostPoseKey, string>;
  hostCenterExplain: string;
  hostPip: Record<HostPoseKey, string>;
  hostRawWarning: string;
}

const W = 1920;
const H = 1080;
const FPS = MR_MEER_LOCKED_SPEC.fps; // 24

const HL_BOXES: Record<string, { x: number; y: number; w: number; h: number }> = {
  hl_hook: { x: 950, y: 212, w: 805, h: 46 },
  hl_arup: { x: 945, y: 196, w: 850, h: 48 },
  hl_news: { x: 945, y: 202, w: 830, h: 48 },
};

// 100% Pure Conversational Pakistani Roman Urdu — zero English prompts, zero Urdu/Hindi scripts
const DOCUMENTARY_BEATS: BeatSpec[] = [
  // CHAPTER 1 — HOOK & FAKE FAMILY CALL SHOCK
  {
    id: 'b01_hook_call',
    chapter: '01 · RAAT KE DO BAJE KI CALL',
    text: 'Zara ek second ke liye imagine karein... raat ke do baje achanak aapke phone ki ghanti bajti hai. Neend mein aap call uthate hain toh doosri taraf aapke bhai ya walid ki roti aur ghabrayi hui aawaz aati hai: ke mera hadsa ho gaya hai, police ne rok liya hai, foran tees hazaar rupaye is account mein bhej do!',
    mode: 'studio_host',
    hostPose: 'warning',
    hostSide: 'left',
    overlayKey: 'gfx_hook_phone',
    sfxOnStart: 'riser',
    sfxMid: 'glitch',
  },
  {
    id: 'b02_hook_twist',
    chapter: '01 · RAAT KE DO BAJE KI CALL',
    text: 'Aap apne pyaron ki aawaz pehchan kar bina soche samjhe paise bhej dete hain — lekin agle hi pal jab aap unke purane saved number par phone milate hain, toh woh ghar ke kamre mein aaram se so rahe hote hain! Jis aawaz par aapne jaan lagane ka faisla kiya, woh aapka bhai nahi balki AI Deepfake tha!',
    mode: 'paper_highlight',
    hostPose: 'explain',
    videoKey: 'vid_phone_1',
    clipStartSec: 0.5,
    overlayKey: 'gfx_hook_phone',
    highlighterKey: 'hl_hook',
    sfxOnStart: 'boom',
    sfxMid: 'paper',
  },
  {
    id: 'b03_intro_meer',
    chapter: '01 · RAAT KE DO BAJE KI CALL',
    text: 'Assalam-o-Alaikum dosto, aap dekh rahe hain Mr Meer Official. Aaj ki is special tehqeeq mein hum aapko aane wale kal ki us sabse khatarnak haqeeqat se rubaru karwane ja rahe hain jahan do hazaar sattais tak shayad aap apni hi aankhon se dekhi video aur apni hi aawaz par bhi yaqeen nahi kar payenge!',
    mode: 'studio_host',
    hostPose: 'explain',
    hostSide: 'center',
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'pop',
  },
  {
    id: 'b04_illusion_truth',
    chapter: '01 · RAAT KE DO BAJE KI CALL',
    text: 'Pichhle sau saal se jab bhi koi video recording ya voice note samne aata tha toh hum fakhar se kehte thay ke camera kabhi jhoot nahi bolta. Lekin aaj artificial intelligence us bharose ke daur ko hamesha ke liye khatam kar rahi hai. Aakhir yeh technology itni khamoshi se aur itni tezi se kaise badh gayi?',
    mode: 'broll_pip',
    hostPose: 'think',
    videoKey: 'vid_face_hd',
    clipStartSec: 0.5,
    sfxOnStart: 'swoosh',
    sfxMid: 'typewriter',
  },

  // CHAPTER 2 — HOW DEEPFAKE & 3-SECOND VOICE CLONE ACTUALLY WORK
  {
    id: 'b05_what_is_deepfake',
    chapter: '02 · TEEN SECOND MEIN AAWAZ CHORI',
    text: 'Sabse pehle samajhte hain ke yeh bala kaam kaise karti hai. Deepfake do lafzon se mil kar bana hai: Deep Learning aur Fake. Iska matlab hai aisi computer machine jo kisi bhi insaan ke chehre ke hazaron isharay, palkon ka jhapakna aur aawaz ke har utaar chadhav ko seekh kar bilkul uska digital hum-shakal bana deti hai.',
    mode: 'studio_host',
    hostPose: 'explain',
    hostSide: 'left',
    overlayKey: 'gfx_voice_clone',
    sfxOnStart: 'slide',
    sfxMid: 'pop',
  },
  {
    id: 'b06_three_seconds',
    chapter: '02 · TEEN SECOND MEIN AAWAZ CHORI',
    text: 'Chaunkane wali baat yeh hai ke do hazaar baais tak kisi ki aawaz ki naqal tayyar karne ke liye kam se kam pandrah se bees minute ki bilkul saaf recording chahiye hoti thi. Lekin aaj ke naye AI systems ko aapke bolne ki sirf teen second ki chhoti si clip chahiye — aur woh aapki poori aawaz chura lete hain!',
    mode: 'broll_pip',
    hostPose: 'warning',
    videoKey: 'vid_mic_1',
    clipStartSec: 0.8,
    overlayKey: 'gfx_voice_clone',
    sfxOnStart: 'impact',
    sfxMid: 'glitch',
  },
  {
    id: 'b07_social_media_trap',
    chapter: '02 · TEEN SECOND MEIN AAWAZ CHORI',
    text: 'Zara sochein, aapne WhatsApp par koi voice note bheja, Facebook ya TikTok par video lagayi, ya kisi anjaan spam call par sirf teen baar Hello bola. Wohi teen second ki aawaz aapke galae ki thartharahat, saans lene ka waqfa aur bolne ka andaaz sab AI ke andar mehfooz karne ke liye kaafi hoti hai.',
    mode: 'broll_pip',
    hostPose: 'explain',
    videoKey: 'vid_phone_2',
    clipStartSec: 1.0,
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'select',
  },
  {
    id: 'b08_live_swap_magic',
    chapter: '02 · TEEN SECOND MEIN AAWAZ CHORI',
    text: 'Aur ab toh yeh khatra sirf purani recorded videos tak mehdood nahi raha. Naye live badal dene wale AI filters ki madad se koi bhi chalaak hacker video call par baith kar apna chehra aur apni aawaz usi waqt kisi doosre insaan mein badal sakta hai — bilkul bina kisi jhatke ya rukawat ke!',
    mode: 'broll_pip',
    hostPose: 'warning',
    videoKey: 'vid_cyber_1',
    clipStartSec: 2.0,
    sfxOnStart: 'glitch',
    sfxMid: 'typewriter',
  },
  {
    id: 'b08b_celebrity_ad_scams',
    chapter: '02 · TEEN SECOND MEIN AAWAZ CHORI',
    text: 'Aur yeh sirf ghar walon ki calls tak mehdood nahi raha! Aaj kal social media par mashhoor cricketers, actors aur business logon ke fake deepfake video ishtehaar chal rahe hain — jahan woh aap se fake apps ya crypto mein paise lagane ko kehte hain, aur hazaron log unki aawaz par yaqeen karke apni mehnat ki kamai gawa baithte hain.',
    mode: 'broll_pip',
    hostPose: 'explain',
    videoKey: 'vid_neural_1',
    clipStartSec: 0.5,
    overlayKey: 'gfx_voice_clone',
    sfxOnStart: 'swoosh',
    sfxMid: 'pop',
  },

  // CHAPTER 3 — THE REAL $25 MILLION HONG KONG ARUP SCAM (DHRUV NEWSPAPER STYLE)
  {
    id: 'b09_arup_case_intro',
    chapter: '03 · PACHEES MILLION DOLLAR KA ASLI SCAM',
    text: 'Agar aapko lagta hai ke yeh sirf filmon ki khayali kahani hai, toh do hazaar chaubis ke shuru mein Hong Kong se aane wali is sachhi akhbari khabar ko dekhein. Duniya ki ek mashhoor engineering company Arup ke ek finance mulazim ko achanak ek zaroori video meeting ka paigham mila.',
    mode: 'paper_highlight',
    hostPose: 'explain',
    videoKey: 'vid_bank_1',
    clipStartSec: 1.0,
    overlayKey: 'gfx_arup_scam',
    highlighterKey: 'hl_arup',
    sfxOnStart: 'paper',
    sfxMid: 'typewriter',
  },
  {
    id: 'b10_arup_zoom_room',
    chapter: '03 · PACHEES MILLION DOLLAR KA ASLI SCAM',
    text: 'Pehle us mulazim ko shuba hua ke shayad yeh koi jaali email hai, lekin jab usne video call shuru ki toh screen par uski company ka sabse bada finance officer aur baaki saare jaane pehchane saathi live maujood thay! Sab bilkul apni asli aawaz, kapdon aur chehre ke saath baat kar rahe thay.',
    mode: 'studio_host',
    hostPose: 'think',
    hostSide: 'left',
    overlayKey: 'gfx_arup_scam',
    sfxOnStart: 'riser',
    sfxMid: 'pop',
  },
  {
    id: 'b11_arup_money_gone',
    chapter: '03 · PACHEES MILLION DOLLAR KA ASLI SCAM',
    text: 'Us mulazim ko poora yaqeen ho gaya aur usne ek khufiya company deal ke naam par pandrah alag qiston mein pachees million dollar yaani taqreeban saat sau karor Pakistani rupaye bhej diye! Baad mein tehqeeq se khula ke us poori video meeting mein uske ilawa har shaks AI Deepfake tha!',
    mode: 'paper_highlight',
    hostPose: 'warning',
    videoKey: 'vid_cyber_2',
    clipStartSec: 1.5,
    overlayKey: 'gfx_arup_scam',
    highlighterKey: 'hl_arup',
    sfxOnStart: 'boom',
    sfxMid: 'impact',
  },
  {
    id: 'b12_global_wave',
    chapter: '03 · PACHEES MILLION DOLLAR KA ASLI SCAM',
    text: 'Aur afsos ke yeh sirf Hong Kong ki kahani nahi rahi. Pakistan, India, Europe aur America har jagah ab aisi jaali aghwa ki calls aa rahi hain jahan maa baap ko unke bachon ki bilkul asli jaisi roti hui AI aawaz suna kar lakhon rupaye foran wasool kiye ja rahe hain.',
    mode: 'studio_host',
    hostPose: 'warning',
    hostSide: 'left',
    overlayKey: 'gfx_map_global',
    sfxOnStart: 'swoosh',
    sfxMid: 'select',
  },

  // CHAPTER 4 — THE 2027 EXPONENTIAL EXPLOSION & END OF TRUST
  {
    id: 'b13_exponential_curve',
    chapter: '04 · DO HAZAAR SATTAIS KA TOOFAN',
    text: 'Ab asal sawaal yeh hai ke do hazaar sattais mein duniya ke saath kya hone wala hai? Alamgir security reports aur mahireen ke mutabiq pichhle chand saalon mein internet par deepfake dhoka-dahi mein nau sau feesad se bhi zyada khaufnak izafa darj kiya ja chuka hai.',
    mode: 'studio_host',
    hostPose: 'explain',
    hostSide: 'left',
    overlayKey: 'gfx_growth_2027',
    sfxOnStart: 'slide',
    sfxMid: 'pop',
  },
  {
    id: 'b14_indistinguishable_reality',
    chapter: '04 · DO HAZAAR SATTAIS KA TOOFAN',
    text: 'Pehle jaali videos mein aankhon ka na jhapakna, chheh ungliyan ya hothon ke paas dhundhlapan dekh kar aam insaan aasani se pehchan leta tha. Lekin aane wale do saalon mein jab yeh taqat har aam mobile chip ke andar hogi, toh aapki aankhein asli aur naqli ka farq bilkul nahi pakad payengi.',
    mode: 'broll_pip',
    hostPose: 'think',
    videoKey: 'vid_chip_1',
    clipStartSec: 0.8,
    overlayKey: 'gfx_growth_2027',
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'glitch',
  },
  {
    id: 'b14b_fake_detector_arms_race',
    chapter: '04 · DO HAZAAR SATTAIS KA TOOFAN',
    text: 'Kai log poochte hain ke kya koi software in fake videos ko pakad nahi sakta? Sach yeh hai ke AI banane wale aur AI pakadne wale software ke darmiyan rozana chor-sipahi ka khel chal raha hai — aur jab tak ek naya detector banta hai, tab tak AI companies us se das guna zyada asli dikhne wala nizam tayyar kar leti hain.',
    mode: 'broll_pip',
    hostPose: 'explain',
    videoKey: 'vid_server_1',
    clipStartSec: 1.5,
    sfxOnStart: 'slide',
    sfxMid: 'typewriter',
  },
  {
    id: 'b15_news_politics_chaos',
    chapter: '04 · DO HAZAAR SATTAIS KA TOOFAN',
    text: 'Zara sochein iska sabse bada asar hamare muashre aur mulk par kya hoga: agar kisi bade election se theek ek raat pehle kisi siyasatdaan ki aisi fake video viral ho jaye jisme woh kuch ghalat ya bhadkau bol raha ho, toh jab tak sach samne aayega tab tak poora maahaul bigad chuka hoga!',
    mode: 'paper_highlight',
    hostPose: 'warning',
    videoKey: 'vid_city_hd',
    clipStartSec: 2.0,
    overlayKey: 'gfx_newspaper_2027',
    highlighterKey: 'hl_news',
    sfxOnStart: 'paper',
    sfxMid: 'typewriter',
  },
  {
    id: 'b16_courts_evidence_crisis',
    chapter: '04 · DO HAZAAR SATTAIS KA TOOFAN',
    text: 'Is se bhi bada khatra adalaton aur qanoon ke liye hai: jab har video aur audio fake ban sakegi, toh phir log asli saboot ko bhi jhoot kehna shuru kar denge! Koi bhi mujrim apni pakdi gayi asli video dekh kar aasani se keh sakega ke yeh mera jurm nahi balki AI ka banaya hua deepfake hai.',
    mode: 'broll_pip',
    hostPose: 'think',
    videoKey: 'vid_cyber_1',
    clipStartSec: 4.0,
    overlayKey: 'gfx_newspaper_2027',
    sfxOnStart: 'impact',
    sfxMid: 'whoosh_fast',
  },
  {
    id: 'b17_bank_biometric_threat',
    chapter: '04 · DO HAZAAR SATTAIS KA TOOFAN',
    text: 'Aaj duniya ke kai bade banks aur helplines aapki pehchan ke liye aapki aawaz wala security lock istemal karti hain. Lekin security mahireen ne sabit kar diya hai ke tayyar ki gayi naqli aawaz aksar un khudkaar voice locks ko bhi chakma de kar aapke bank account ke andar daakhil ho sakti hai.',
    mode: 'broll_pip',
    hostPose: 'warning',
    videoKey: 'vid_bank_1',
    clipStartSec: 3.5,
    sfxOnStart: 'glitch',
    sfxMid: 'select',
  },

  // CHAPTER 5 — HOW TO DETECT & PROTECT YOURSELF (SOLUTIONS)
  {
    id: 'b18_digital_watermark',
    chapter: '05 · KHUD KO KAISE BACHAYEIN?',
    text: 'Lekin dosto iska matlab yeh hargiz nahi ke insaniyat bilkul be-bas ho chuki hai. Duniya bhar ke tech mahireen ab har asli mobile camera aur microphone ke andar ek khufiya digital nishan lagane par kaam kar rahe hain, taake software foran asli aur AI video ki tashkhees kar sake.',
    mode: 'broll_pip',
    hostPose: 'explain',
    videoKey: 'vid_sci_1',
    clipStartSec: 2.0,
    sfxOnStart: 'chime',
    sfxMid: 'pop',
  },
  {
    id: 'b18b_laws_and_awareness',
    chapter: '05 · KHUD KO KAISE BACHAYEIN?',
    text: 'Hukoomatein bhi ab jaag rahi hain: Europe, America aur kai Asian mumalik mein ijazat ke baghair kisi ki aawaz ya chehra clone karne par sakht jurmane aur qaid ki sazaon ke naye qanoon banaye ja rahe hain — lekin do hazaar sattais se pehle sabse badi dhaal sirf aapki apni hoshiyari aur aqal hai.',
    mode: 'broll_pip',
    hostPose: 'think',
    videoKey: 'vid_city_hd',
    clipStartSec: 5.5,
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'select',
  },
  {
    id: 'b19_secret_code_word',
    chapter: '05 · KHUD KO KAISE BACHAYEIN?',
    text: 'Magar jab tak woh nizam har jagah aam nahi hota, aapki hifazat aapke apne haath mein hai — aur uske teen sabse ahem asool aaj hi likh lein. Pehla asool: aaj hi apne ghar walon aur kareebi doston ke saath ek khufiya Family Code Word tay karein jo kabhi WhatsApp ya chat par na likha ho!',
    mode: 'studio_host',
    hostPose: 'warning',
    hostSide: 'left',
    overlayKey: 'gfx_shield_rules',
    sfxOnStart: 'slide',
    sfxMid: 'select',
  },
  {
    id: 'b20_callback_habit',
    chapter: '05 · KHUD KO KAISE BACHAYEIN?',
    text: 'Doosra ahem asool: agar kabhi kisi anjaan number ya WhatsApp se foran paise maangne wali emotional call aaye — chahe woh sau feesad aapke bhai ya walid jaisi lage — toh ghabrayein mat, foran woh call kaatein aur unke purane saved number par khud callback karke tasdeeq karein.',
    mode: 'broll_pip',
    hostPose: 'explain',
    videoKey: 'vid_phone_1',
    clipStartSec: 2.0,
    overlayKey: 'gfx_shield_rules',
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'pop',
  },
  {
    id: 'b21_video_call_trick',
    chapter: '05 · KHUD KO KAISE BACHAYEIN?',
    text: 'Teesra aur sabse smart tareeqa: agar video call par zara sa bhi shuba ho toh samne wale se bolein ke apna haath chehre ke theek saamne le ja kar sideways mud kar dikhayein. Live deepfake systems aaj bhi side angle aur haath ke beech aane par ajeeb glitch dikha kar pakde jaate hain!',
    mode: 'broll_pip',
    hostPose: 'explain',
    videoKey: 'vid_phone_2',
    clipStartSec: 2.5,
    overlayKey: 'gfx_shield_rules',
    sfxOnStart: 'glitch',
    sfxMid: 'typewriter',
  },
  {
    id: 'b22_protect_voice_online',
    chapter: '05 · KHUD KO KAISE BACHAYEIN?',
    text: 'Iske ilawa apne social media accounts par privacy sakht rakhein aur anjaan spam calls par zyada der bolne se bachein. Hamesha yaad rakhein ke internet par aapki har khuli voice recording aapki aawaz ki digital chabi kisi anjaan dhokebaaz ke haath mein de sakti hai.',
    mode: 'broll_pip',
    hostPose: 'think',
    videoKey: 'vid_server_1',
    clipStartSec: 4.0,
    sfxOnStart: 'swoosh',
    sfxMid: 'select',
  },
  {
    id: 'b22b_verify_before_share',
    chapter: '05 · KHUD KO KAISE BACHAYEIN?',
    text: 'Aakhri aur sabse ahem baat: agar kabhi aapko WhatsApp ya Facebook par kisi siyasatdaan, aalim ya mashhoor shaksiyat ki koi hairat-angez video forward mile, toh bina tasdeeq kiye usay aage share karna band karein — kyunki ek share aapki taraf se jhoot ko aag ki tarah phaila sakta hai.',
    mode: 'broll_pip',
    hostPose: 'warning',
    videoKey: 'vid_neural_1',
    clipStartSec: 2.5,
    sfxOnStart: 'impact',
    sfxMid: 'pop',
  },

  // CHAPTER 6 — CONCLUSION & TOPIC QUESTION + MR MEER OFFICIAL CTA
  {
    id: 'b23_future_message',
    chapter: '06 · AAPKA FAISLA AUR MR MEER OFFICIAL',
    text: 'Dosto, technology kabhi khud buri nahi hoti, lekin jab woh galat haathon mein chali jaye toh hamara andha bharosa hi hamari sabse badi kamzori ban sakta hai. Do hazaar sattais ki duniya mein samajhdaar wohi hoga jo har video dekhne ya aawaz sunne ke baad pehle verify karega aur phir yaqeen karega.',
    mode: 'studio_host',
    hostPose: 'think',
    hostSide: 'left',
    overlayKey: 'gfx_question_cta',
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'chime',
  },
  {
    id: 'b24_question_cta',
    chapter: '06 · AAPKA FAISLA AUR MR MEER OFFICIAL',
    text: 'Aakhir mein ek zaroori sawal aapke liye: kya aapko lagta hai ke do hazaar sattais se pehle AI Voice Cloning aur Deepfakes par sakht qanooni pabandi lagni chahiye, aur kya aap apne ghar walon ka secret code word aaj banayenge? Comment mein zaroor batayein, video ko like karein, aur Mr Meer Official ko subscribe karna mat bhulein!',
    mode: 'studio_host',
    hostPose: 'warning',
    hostSide: 'left',
    overlayKey: 'gfx_question_cta',
    sfxOnStart: 'chime',
    sfxMid: 'select',
  },
];

async function prepareDeepfakeAssets(workDir: string): Promise<DeepfakeAssets> {
  const dfDir = path.resolve(process.cwd(), '.work', 'real_media_deepfake');
  const antiDir = path.resolve(process.cwd(), '.work', 'real_media_antimatter');
  const sharedDir = path.resolve(process.cwd(), '.work', 'real_media');
  const imgDir = path.resolve(process.cwd(), 'src', 'assets', 'images');

  const reqFile = (p: string) => {
    if (!fsSync.existsSync(p) || fsSync.statSync(p).size < 2048) {
      throw new Error(`Missing cached media asset: ${p}`);
    }
    return p;
  };

  const findImg = async (prefix: string) => {
    const files = await fs.readdir(imgDir);
    const match = files.find((f) => f.startsWith(prefix));
    if (!match) throw new Error(`Missing generated asset: ${prefix}`);
    return path.join(imgDir, match);
  };

  const [studioBg, cloneSplitImg, rawExplain, rawWarning, rawThink] = await Promise.all([
    findImg('deepfake_studio_bg_'),
    findImg('deepfake_clone_split_'),
    findImg('anime_host_explain_'),
    findImg('anime_host_warning_'),
    findImg('anime_host_think_'),
  ]);

  // Pre-key and pre-scale Masked Anime Host PNGs once (3x faster FFmpeg overlay!)
  const buildScaledKeyHost = async (srcJpg: string, outName: string, targetH: number): Promise<string> => {
    const outPng = path.join(workDir, outName);
    await runCmd('ffmpeg', [
      '-y',
      '-i',
      srcJpg,
      '-vf',
      `format=rgba,chromakey=0x00FF00:0.26:0.08,despill=type=green:mix=0.6:expand=0.2,scale=-1:${targetH}:flags=lanczos`,
      outPng,
    ]);
    return outPng;
  };

  const [
    ancExplain,
    ancWarning,
    ancThink,
    hostCenterExplain,
    pipExplain,
    pipWarning,
    pipThink,
    rawWarnPng,
  ] = await Promise.all([
    buildScaledKeyHost(rawExplain, 'anc_explain.png', 840),
    buildScaledKeyHost(rawWarning, 'anc_warning.png', 840),
    buildScaledKeyHost(rawThink, 'anc_think.png', 840),
    buildScaledKeyHost(rawExplain, 'anc_center.png', 920),
    buildScaledKeyHost(rawExplain, 'pip_explain.png', 440),
    buildScaledKeyHost(rawWarning, 'pip_warning.png', 440),
    buildScaledKeyHost(rawThink, 'pip_think.png', 440),
    buildScaledKeyHost(rawWarning, 'thumb_warn.png', 930),
  ]);

  // Pre-scale studio background to 2080x1170 once for ultra-fast smooth Ken-Burns pan/crop
  const studioPanPng = path.join(workDir, 'studio_pan.jpg');
  await runCmd('ffmpeg', [
    '-y',
    '-i',
    studioBg,
    '-vf',
    'scale=2080:1170:force_original_aspect_ratio=increase,crop=2080:1170',
    '-q:v',
    '2',
    studioPanPng,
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
    paper: await trimSfx(reqFile(path.join(dfDir, 'sfx_paper.mp3')), 'sfx_paper.wav', 0.0, 1.15, 0.92),
    typewriter: await trimSfx(reqFile(path.join(dfDir, 'sfx_typewriter.mp3')), 'sfx_typewriter.wav', 0.2, 1.35, 0.72),
    glitch: await trimSfx(reqFile(path.join(dfDir, 'sfx_glitch.mp3')), 'sfx_glitch.wav', 0.0, 0.95, 0.85),
    swoosh: await trimSfx(reqFile(path.join(dfDir, 'sfx_swoosh.mp3')), 'sfx_swoosh.wav', 0.0, 0.80, 0.90),
    whoosh_deep: await trimSfx(reqFile(path.join(sharedDir, 'sfx_whoosh_deep.mp3')), 'sfx_whoosh_deep.wav', 0.2, 1.20, 0.90),
    whoosh_fast: await trimSfx(reqFile(path.join(sharedDir, 'sfx_whoosh_fast.mp3')), 'sfx_whoosh_fast.wav', 0.45, 0.80, 0.88),
    boom: await trimSfx(reqFile(path.join(antiDir, 'sfx_boom.mp3')), 'sfx_boom.wav', 0.0, 2.00, 0.92),
    riser: await trimSfx(reqFile(path.join(antiDir, 'sfx_riser.mp3')), 'sfx_riser.wav', 0.0, 2.30, 0.88),
    impact: await trimSfx(reqFile(path.join(sharedDir, 'sfx_impact_big.mp3')), 'sfx_impact.wav', 1.1, 1.60, 0.90),
    slide: await trimSfx(reqFile(path.join(sharedDir, 'sfx_tech_slide.mp3')), 'sfx_slide.wav', 0.0, 1.10, 1.02),
    select: await trimSfx(reqFile(path.join(sharedDir, 'sfx_tech_select.mp3')), 'sfx_select.wav', 0.0, 0.50, 1.00),
    pop: await trimSfx(reqFile(path.join(sharedDir, 'sfx_pop_hard.mp3')), 'sfx_pop.wav', 0.0, 0.45, 0.95),
    chime: await trimSfx(reqFile(path.join(antiDir, 'sfx_chime.mp3')), 'sfx_chime.wav', 0.0, 1.40, 0.82),
  };

  return {
    mus188: reqFile(path.join(antiDir, 'mus_zem_188.mp3')),
    mus565: reqFile(path.join(antiDir, 'mus_zem_565.mp3')),
    mus615: reqFile(path.join(antiDir, 'mus_zem_615.mp3')),
    sfx,
    videos: {
      vid_phone_1: reqFile(path.join(dfDir, 'vid_phone_1.mp4')),
      vid_phone_2: reqFile(path.join(dfDir, 'vid_phone_2.mp4')),
      vid_cyber_1: reqFile(path.join(dfDir, 'vid_cyber_1.mp4')),
      vid_cyber_2: reqFile(path.join(dfDir, 'vid_cyber_2.mp4')),
      vid_server_1: reqFile(path.join(dfDir, 'vid_server_1.mp4')),
      vid_mic_1: reqFile(path.join(dfDir, 'vid_mic_1.mp4')),
      vid_bank_1: reqFile(path.join(dfDir, 'vid_bank_1.mp4')),
      vid_city_hd: reqFile(path.join(dfDir, 'vid_city_hd.mp4')),
      vid_face_hd: reqFile(path.join(dfDir, 'vid_face_hd.mp4')),
      vid_chip_1: reqFile(path.join(dfDir, 'vid_chip_1.mp4')),
      vid_neural_1: reqFile(path.join(dfDir, 'vid_neural_1.mp4')),
      vid_sci_1: reqFile(path.join(antiDir, 'vid_sci_1.mp4')),
    },
    studioBg: studioPanPng,
    cloneSplitImg,
    hostAnchor: {
      explain: ancExplain,
      warning: ancWarning,
      think: ancThink,
    },
    hostCenterExplain,
    hostPip: {
      explain: pipExplain,
      warning: pipWarning,
      think: pipThink,
    },
    hostRawWarning: rawWarnPng,
  };
}

async function normalizeBeatVoice(inWav: string, outWav: string, tempo: number): Promise<number> {
  const tempoPart = Math.abs(tempo - 1.0) < 0.015 ? '' : `atempo=${tempo.toFixed(3)},`;
  const af = `${tempoPart}${MR_MEER_LOCKED_SPEC.voiceMasterFilter}`;
  await runCmd('ffmpeg', [
    '-y',
    '-threads',
    '2',
    '-i',
    inWav,
    '-af',
    af,
    '-ar',
    '44100',
    '-ac',
    '2',
    '-c:a',
    'pcm_s16le',
    outWav,
  ]);
  return (await probeMedia(outWav)).durationSec;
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

  for (let i = 0; i < mixBuf.length; i++) {
    const v = Math.max(-0.99, Math.min(0.99, mixBuf[i]));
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
  const seg1End = params.totalSec * 0.34;
  const seg2Start = seg1End - 2.0;
  const seg2End = params.totalSec * 0.68;
  const seg3Start = seg2End - 2.0;

  const cut1 = params.outWav.replace('.wav', '_c1.wav');
  const cut2 = params.outWav.replace('.wav', '_c2.wav');
  const cut3 = params.outWav.replace('.wav', '_c3.wav');

  await runCmd('ffmpeg', [
    '-y',
    '-stream_loop',
    '-1',
    '-i',
    params.mus565,
    '-t',
    seg1End.toFixed(2),
    '-af',
    `afade=t=in:st=0:d=1.2,afade=t=out:st=${Math.max(1, seg1End - 2.2).toFixed(2)}:d=2.2`,
    '-ar',
    '44100',
    '-ac',
    '2',
    '-c:a',
    'pcm_s16le',
    cut1,
  ]);

  const d2 = seg2End - seg2Start;
  await runCmd('ffmpeg', [
    '-y',
    '-stream_loop',
    '-1',
    '-i',
    params.mus188,
    '-t',
    d2.toFixed(2),
    '-af',
    `afade=t=in:st=0:d=2.0,afade=t=out:st=${Math.max(1, d2 - 2.2).toFixed(2)}:d=2.2`,
    '-ar',
    '44100',
    '-ac',
    '2',
    '-c:a',
    'pcm_s16le',
    cut2,
  ]);

  const d3 = params.totalSec - seg3Start + 0.5;
  await runCmd('ffmpeg', [
    '-y',
    '-stream_loop',
    '-1',
    '-i',
    params.mus615,
    '-t',
    d3.toFixed(2),
    '-af',
    `afade=t=in:st=0:d=2.0,afade=t=out:st=${Math.max(1, d3 - 2.5).toFixed(2)}:d=2.5`,
    '-ar',
    '44100',
    '-ac',
    '2',
    '-c:a',
    'pcm_s16le',
    cut3,
  ]);

  await assembleStereoPcmTrack(
    [
      { path: cut1, startSec: 0, gain: 0.9 },
      { path: cut2, startSec: seg2Start, gain: 0.9 },
      { path: cut3, startSec: seg3Start, gain: 0.9 },
    ],
    params.totalSec,
    params.outWav
  );
}

async function renderDhruvGraphicsAndThumbnail(params: {
  workDir: string;
  thumbOutPath: string;
  studioBg: string;
  cloneSplitImg: string;
  hostWarningPng: string;
}): Promise<{
  watermarkPng: string;
  overlays: Record<OverlayKey, string>;
  highlighters: Record<string, string>;
}> {
  const overlaysDir = path.join(params.workDir, 'overlays');
  await fs.mkdir(overlaysDir, { recursive: true });
  const watermarkPng = path.join(overlaysDir, 'watermark.png');

  const cloneB64 = (await fs.readFile(params.cloneSplitImg)).toString('base64');
  const studioB64 = (await fs.readFile(params.studioBg)).toString('base64');
  const hostWarnB64 = (await fs.readFile(params.hostWarningPng)).toString('base64');

  const candidateExes = [
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    chromium.executablePath(),
  ];
  const resolvedExe = candidateExes.find((p) => fsSync.existsSync(p));
  const browser = await chromium.launch({
    ...(resolvedExe ? { executablePath: resolvedExe } : {}),
    headless: true,
    args: ['--no-sandbox', '--disable-gpu-sandbox'],
  });

  const overlays = {} as Record<OverlayKey, string>;
  const highlighters: Record<string, string> = {};

  try {
    const context = await browser.newContext({
      viewport: { width: W, height: H },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent;width:${W}px;height:${H}px;font-family:'DejaVu Sans',system-ui,sans-serif;">
      <div style="position:absolute;top:24px;right:34px;padding:7px 14px;border-radius:6px;background:rgba(8,12,22,0.50);border:1px solid rgba(56,189,248,0.38);color:rgba(255,255,255,0.85);font-size:16px;font-weight:800;letter-spacing:2px;">
        MR MEER OFFICIAL
      </div>
    </body></html>`);
    await page.screenshot({ path: watermarkPng, omitBackground: true });

    const paperCss = `
      background: linear-gradient(135deg, #f6f1e3 0%, #ebe2ce 100%);
      color: #111827;
      border-radius: 6px;
      box-shadow: 0 28px 65px rgba(0,0,0,0.78), inset 0 0 40px rgba(120,90,40,0.12);
      border: 3px solid #ffffff;
    `;

    const graphicHtmlMap: Record<OverlayKey, string> = {
      gfx_hook_phone: `
        <div style="position:absolute;right:70px;top:115px;width:930px;padding:30px 34px;transform:rotate(-0.8deg);${paperCss}">
          <div style="position:absolute;top:-16px;left:50%;transform:translateX(-50%);width:32px;height:32px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#ef4444,#7f1d1d);box-shadow:0 6px 14px rgba(0,0,0,0.5);"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #cbd5e1;padding-bottom:12px;margin-bottom:18px;">
            <span style="background:#dc2626;color:#fff;font-size:15px;font-weight:900;padding:5px 12px;border-radius:4px;letter-spacing:1.4px;">KHATRA ALERT · FAKE CALL</span>
            <span style="font-size:15px;font-weight:800;color:#475569;">RAAT 02:14 AM · ANJAAN NUMBER</span>
          </div>
          <div style="font-size:38px;font-weight:900;color:#0f172a;line-height:1.22;margin-bottom:16px;">
            "MERA HADSA HO GAYA HAI — FORAN 30,000 BHEJ DO!"
          </div>
          <div style="padding:16px 20px;background:#0f172a;color:#f8fafc;border-radius:8px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:14px;color:#38bdf8;font-weight:800;letter-spacing:1.2px;">ASAL HAQEEQAT</div>
              <div style="font-size:24px;font-weight:900;color:#facc15;margin-top:4px;">SIRF 3 SECOND KI AWAZ SE AI CLONE!</div>
            </div>
            <div style="padding:10px 18px;border:3px solid #ef4444;border-radius:50px;color:#fca5a5;font-size:18px;font-weight:900;">100% FAKE</div>
          </div>
        </div>`,

      gfx_arup_scam: `
        <div style="position:absolute;right:68px;top:110px;width:940px;padding:30px 36px;transform:rotate(0.7deg);${paperCss}">
          <div style="position:absolute;top:-16px;right:70px;width:30px;height:30px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#ef4444,#7f1d1d);box-shadow:0 6px 14px rgba(0,0,0,0.5);"></div>
          <div style="font-family:Georgia,serif;font-size:16px;font-weight:700;letter-spacing:2px;color:#7f1d1d;border-bottom:3px double #1e293b;padding-bottom:8px;margin-bottom:16px;">
            ASLI AKHBARI KHABAR · HONG KONG · 2024
          </div>
          <div style="font-size:40px;font-weight:900;color:#0f172a;line-height:1.18;margin-bottom:16px;">
            VIDEO CALL PAR POORI COMPANY FAKE NIKLI: $25 MILLION CHORI!
          </div>
          <div style="font-size:21px;color:#334155;line-height:1.5;margin-bottom:18px;font-weight:600;">
            Arup company ke mulazim ne screen par apne finance boss aur saathiyon ko live dekha — aur <span style="background:rgba(239,68,68,0.22);padding:2px 6px;border-bottom:3px solid #dc2626;font-weight:900;color:#991b1b;">700 KAROR RUPAYE</span> transfer kar diye!
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">
            <div style="background:#0f172a;color:#fff;padding:12px 14px;border-radius:8px;text-align:center;">
              <div style="font-size:12px;color:#94a3b8;font-weight:700;">CHORI KI RAQAM</div>
              <div style="font-size:26px;font-weight:900;color:#facc15;margin-top:2px;">$25 MILLION</div>
            </div>
            <div style="background:#0f172a;color:#fff;padding:12px 14px;border-radius:8px;text-align:center;">
              <div style="font-size:12px;color:#94a3b8;font-weight:700;">QISTEIN / TRANSFERS</div>
              <div style="font-size:26px;font-weight:900;color:#38bdf8;margin-top:2px;">15 TRANSFERS</div>
            </div>
            <div style="background:#7f1d1d;color:#fff;padding:12px 14px;border-radius:8px;text-align:center;border:2px solid #ef4444;">
              <div style="font-size:12px;color:#fecaca;font-weight:700;">CALL PAR LOG</div>
              <div style="font-size:26px;font-weight:900;color:#ffffff;margin-top:2px;">SAB AI FAKE!</div>
            </div>
          </div>
        </div>`,

      gfx_voice_clone: `
        <div style="position:absolute;right:68px;top:125px;width:930px;padding:28px 32px;border-radius:14px;background:rgba(8,12,24,0.90);border:2px solid #38bdf8;box-shadow:0 26px 70px rgba(0,0,0,0.75);">
          <div style="font-size:14px;font-weight:800;letter-spacing:2px;color:#38bdf8;margin-bottom:6px;">AI AWAZ CHORI KA FORMULA</div>
          <div style="font-size:32px;font-weight:900;color:#ffffff;margin-bottom:20px;">3 SECOND KI AWAZ SE DIGITAL COPY</div>
          <div style="display:grid;grid-template-columns:1fr 40px 1fr 40px 1fr;align-items:center;gap:8px;">
            <div style="padding:18px;border-radius:10px;background:#0f172a;border:1.5px solid rgba(56,189,248,0.5);">
              <div style="font-size:13px;font-weight:900;color:#facc15;">QADAM 01</div>
              <div style="font-size:20px;font-weight:900;color:#fff;margin:6px 0;">3 SEC AUDIO</div>
              <div style="font-size:14px;color:#cbd5e1;">Status, Reel ya Spam Call par sirf "Hello"</div>
            </div>
            <div style="text-align:center;font-size:28px;color:#facc15;font-weight:900;">→</div>
            <div style="padding:18px;border-radius:10px;background:#0f172a;border:1.5px solid rgba(168,85,247,0.6);">
              <div style="font-size:13px;font-weight:900;color:#c084fc;">QADAM 02</div>
              <div style="font-size:20px;font-weight:900;color:#fff;margin:6px 0;">AI NAQSHA</div>
              <div style="font-size:14px;color:#cbd5e1;">Saans, lehja aur galae ki pitch mehfooz</div>
            </div>
            <div style="text-align:center;font-size:28px;color:#ef4444;font-weight:900;">→</div>
            <div style="padding:18px;border-radius:10px;background:rgba(153,27,27,0.35);border:2px solid #ef4444;">
              <div style="font-size:13px;font-weight:900;color:#fecaca;">QADAM 03</div>
              <div style="font-size:20px;font-weight:900;color:#fff;margin:6px 0;">LIVE FAKE CALL</div>
              <div style="font-size:14px;color:#fee2e2;">Aapki aawaz mein koi bhi jumla bolna!</div>
            </div>
          </div>
        </div>`,

      gfx_growth_2027: `
        <div style="position:absolute;right:68px;top:120px;width:930px;padding:28px 34px;border-radius:14px;background:rgba(8,12,24,0.92);border:2px solid #ef4444;box-shadow:0 26px 70px rgba(0,0,0,0.75);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
            <div>
              <div style="font-size:14px;font-weight:800;letter-spacing:2px;color:#fca5a5;">SECURITY REPORTS · 2019 SE 2027</div>
              <div style="font-size:32px;font-weight:900;color:#ffffff;">DEEPFAKE FRAUD MEIN +900% IZAFA!</div>
            </div>
            <div style="padding:8px 16px;background:#dc2626;color:#fff;font-size:18px;font-weight:900;border-radius:8px;">BEHAD KHATARNAK</div>
          </div>
          <div style="display:flex;align-items:flex-end;gap:28px;height:210px;padding:18px 24px 12px;background:rgba(15,23,42,0.85);border-radius:10px;border:1px solid rgba(255,255,255,0.12);">
            <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;">
              <div style="font-size:16px;font-weight:800;color:#94a3b8;margin-bottom:6px;">SHURUAAT</div>
              <div style="width:72%;height:26px;background:#38bdf8;border-radius:6px 6px 0 0;"></div>
              <div style="font-size:18px;font-weight:900;color:#fff;margin-top:8px;">2019</div>
            </div>
            <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;">
              <div style="font-size:16px;font-weight:800;color:#fbbf24;margin-bottom:6px;">TEZ RAFTAAR</div>
              <div style="width:72%;height:78px;background:#f59e0b;border-radius:6px 6px 0 0;"></div>
              <div style="font-size:18px;font-weight:900;color:#fff;margin-top:8px;">2023</div>
            </div>
            <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;">
              <div style="font-size:16px;font-weight:800;color:#fb7185;margin-bottom:6px;">20 MIN -> 3 SEC</div>
              <div style="width:72%;height:125px;background:#ef4444;border-radius:6px 6px 0 0;"></div>
              <div style="font-size:18px;font-weight:900;color:#fff;margin-top:8px;">2025</div>
            </div>
            <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;">
              <div style="font-size:18px;font-weight:900;color:#facc15;margin-bottom:6px;">100% ASLI JAISE</div>
              <div style="width:76%;height:165px;background:linear-gradient(180deg,#facc15,#dc2626);border-radius:6px 6px 0 0;box-shadow:0 0 28px rgba(239,68,68,0.6);"></div>
              <div style="font-size:20px;font-weight:900;color:#facc15;margin-top:8px;">2027</div>
            </div>
          </div>
        </div>`,

      gfx_map_global: `
        <div style="position:absolute;right:68px;top:120px;width:930px;padding:28px 34px;border-radius:14px;background:rgba(7,12,22,0.92);border:2px solid rgba(56,189,248,0.65);box-shadow:0 26px 70px rgba(0,0,0,0.75);">
          <div style="font-size:14px;font-weight:800;letter-spacing:2px;color:#38bdf8;margin-bottom:6px;">DUNIYA BHAR MEIN CYBER ALERTS</div>
          <div style="font-size:30px;font-weight:900;color:#ffffff;margin-bottom:18px;">AI VOICE SCAMS KA POORA JAAL</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
            <div style="padding:16px;border-radius:10px;background:#0f172a;border-left:5px solid #ef4444;">
              <div style="font-size:19px;font-weight:900;color:#facc15;">PAKISTAN &amp; INDIA</div>
              <div style="font-size:15px;color:#e2e8f0;margin-top:5px;">Ghar walon ki aawaz mein emergency paison ki calls aur fake police alerts</div>
            </div>
            <div style="padding:16px;border-radius:10px;background:#0f172a;border-left:5px solid #38bdf8;">
              <div style="font-size:19px;font-weight:900;color:#38bdf8;">HONG KONG · LONDON</div>
              <div style="font-size:15px;color:#e2e8f0;margin-top:5px;">Fake Boss aur CFO video meetings ke zariye karoron dollar transfer scams</div>
            </div>
            <div style="grid-column:span 2;padding:14px 18px;border-radius:10px;background:rgba(220,38,38,0.22);border:1.5px solid #ef4444;display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:19px;font-weight:900;color:#ffffff;">HAR ANJAAN AUDIO PAR BHAROSA KHATAM!</span>
              <span style="font-size:16px;font-weight:900;color:#facc15;">VERIFY ZAROOR KAREIN</span>
            </div>
          </div>
        </div>`,

      gfx_newspaper_2027: `
        <div style="position:absolute;right:68px;top:115px;width:930px;padding:30px 36px;transform:rotate(-0.6deg);${paperCss}">
          <div style="font-family:Georgia,serif;font-size:15px;font-weight:800;letter-spacing:2px;color:#b91c1c;border-bottom:3px solid #1e293b;padding-bottom:8px;margin-bottom:16px;">
            SPECIAL REPORT · 2027 KI SABSE BADI TABDEELI
          </div>
          <div style="font-size:38px;font-weight:900;color:#0f172a;line-height:1.2;margin-bottom:16px;">
            "JAB HAR VIDEO FAKE BAN SAKEGI, TOH ASLI SABOOT PAR BHI KYA YAQEEN BACHEGA?"
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:14px;">
            <div style="padding:14px 16px;background:#fff;border:2px solid #dc2626;border-radius:8px;">
              <div style="font-size:15px;font-weight:900;color:#dc2626;">SIYASAT &amp; KHABREIN</div>
              <div style="font-size:16px;font-weight:700;color:#1e293b;margin-top:4px;">Election se pehle fake bayan viral kar ke awaam ko gumrah karna</div>
            </div>
            <div style="padding:14px 16px;background:#fff;border:2px solid #0f172a;border-radius:8px;">
              <div style="font-size:15px;font-weight:900;color:#0f172a;">ADALAT &amp; SABOOT</div>
              <div style="font-size:16px;font-weight:700;color:#1e293b;margin-top:4px;">Har mujrim apni asli video dekh kar bolega: yeh AI Deepfake hai!</div>
            </div>
          </div>
        </div>`,

      gfx_shield_rules: `
        <div style="position:absolute;right:68px;top:115px;width:930px;padding:28px 34px;border-radius:14px;background:rgba(7,12,24,0.92);border:2px solid #10b981;box-shadow:0 26px 70px rgba(0,0,0,0.75);">
          <div style="font-size:14px;font-weight:800;letter-spacing:2px;color:#34d399;margin-bottom:6px;">HIFAZATI GUIDE · MR MEER OFFICIAL</div>
          <div style="font-size:30px;font-weight:900;color:#ffffff;margin-bottom:18px;">KHUD KO BACHANE KE 3 ZAROORI ASOOL</div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div style="padding:14px 18px;border-radius:10px;background:#0f172a;border-left:5px solid #facc15;display:flex;align-items:center;gap:16px;">
              <span style="font-size:24px;font-weight:900;color:#facc15;">01</span>
              <div><b style="font-size:19px;color:#fff;">FAMILY SECRET CODE WORD:</b> <span style="font-size:16px;color:#cbd5e1;">Ghar walon se khufiya lafz tay karein jo kabhi online na likha ho.</span></div>
            </div>
            <div style="padding:14px 18px;border-radius:10px;background:#0f172a;border-left:5px solid #38bdf8;display:flex;align-items:center;gap:16px;">
              <span style="font-size:24px;font-weight:900;color:#38bdf8;">02</span>
              <div><b style="font-size:19px;color:#fff;">CALL KAAT KAR DOBARA DIAL:</b> <span style="font-size:16px;color:#cbd5e1;">Paise maangne par foran asli saved number par call back karein.</span></div>
            </div>
            <div style="padding:14px 18px;border-radius:10px;background:#0f172a;border-left:5px solid #34d399;display:flex;align-items:center;gap:16px;">
              <span style="font-size:24px;font-weight:900;color:#34d399;">03</span>
              <div><b style="font-size:19px;color:#fff;">HAATH &amp; SIDE ANGLE TEST:</b> <span style="font-size:16px;color:#cbd5e1;">Video call par shuba ho toh chehre ke saamne haath laane ko kahein!</span></div>
            </div>
          </div>
        </div>`,

      gfx_question_cta: `
        <div style="position:absolute;right:68px;top:135px;width:940px;padding:34px 38px;border-radius:16px;background:rgba(7,11,20,0.92);border:2.5px solid #facc15;box-shadow:0 28px 75px rgba(0,0,0,0.8);text-align:center;">
          <div style="font-size:15px;font-weight:800;letter-spacing:2.4px;color:#38bdf8;">AAJ KA SAWAL · COMMENTS MEIN BATAYEIN</div>
          <div style="font-size:33px;font-weight:900;color:#ffffff;margin:14px 0 22px;line-height:1.3;">
            KYA 2027 SE PEHLE AI VOICE CLONING PAR<br/><span style="color:#facc15;">SAKHT QANOONI PABANDI LAGNI CHAHIYE?</span>
          </div>
          <div style="display:inline-block;padding:14px 36px;border-radius:10px;background:#dc2626;color:#ffffff;font-size:22px;font-weight:900;letter-spacing:1.2px;box-shadow:0 10px 28px rgba(220,38,38,0.45);">
            LIKE · SHARE · SUBSCRIBE MR MEER OFFICIAL
          </div>
        </div>`,
    };

    for (const key of Object.keys(graphicHtmlMap) as OverlayKey[]) {
      const outPng = path.join(overlaysDir, `${key}.png`);
      await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent;width:${W}px;height:${H}px;font-family:'DejaVu Sans',system-ui,sans-serif;">
        ${graphicHtmlMap[key]}
      </body></html>`);
      await page.screenshot({ path: outPng, omitBackground: true });
      overlays[key] = outPng;
    }

    for (const [k, box] of Object.entries(HL_BOXES)) {
      const hlPath = path.join(overlaysDir, `${k}.png`);
      await page.setViewportSize({ width: box.w, height: box.h });
      await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent;width:${box.w}px;height:${box.h}px;overflow:hidden;">
        <div style="width:${box.w - 4}px;height:${box.h - 6}px;background:rgba(239,68,68,0.36);border-bottom:6px solid #dc2626;border-radius:4px;"></div>
      </body></html>`);
      await page.screenshot({ path: hlPath, omitBackground: true });
      highlighters[k] = hlPath;
    }
    await page.setViewportSize({ width: W, height: H });

    // 1920x1080 High-CTR Dhruv Rathee Style Thumbnail (Masked Anonymous Anime Host + Red Arrow + Red Circle + Roman Urdu)
    await page.setContent(`<!doctype html><html><body style="margin:0;width:${W}px;height:${H}px;background:#05070d;font-family:'DejaVu Sans',system-ui,sans-serif;overflow:hidden;position:relative;">
      <img src="data:image/jpeg;base64,${studioB64}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.45;" />
      <img src="data:image/jpeg;base64,${cloneB64}" style="position:absolute;right:0;top:0;width:62%;height:100%;object-fit:cover;filter:contrast(1.18) saturate(1.25);" />
      <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,8,16,0.94) 0%,rgba(5,8,16,0.65) 45%,rgba(5,8,16,0.18) 100%);"></div>

      <img src="data:image/png;base64,${hostWarnB64}" style="position:absolute;left:36px;bottom:0;height:930px;width:auto;filter:drop-shadow(0 20px 45px rgba(0,0,0,0.95));" />

      <div style="position:absolute;right:215px;top:248px;width:335px;height:335px;border-radius:50%;border:10px solid #ef4444;box-shadow:0 0 38px rgba(239,68,68,0.85),inset 0 0 25px rgba(239,68,68,0.35);"></div>

      <svg viewBox="0 0 300 140" style="position:absolute;left:760px;top:418px;width:330px;height:150px;filter:drop-shadow(0 8px 18px rgba(0,0,0,0.9));">
        <path d="M10 90 Q120 15 235 48 L220 20 L292 60 L225 104 L236 74 Q125 46 28 112 Z" fill="#ef4444" stroke="#ffffff" stroke-width="5"/>
      </svg>

      <div style="position:absolute;top:46px;right:56px;text-align:right;">
        <div style="display:inline-block;padding:12px 30px;background:#dc2626;color:#ffffff;font-size:38px;font-weight:900;letter-spacing:2px;border:3px solid #facc15;border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,0.85);">
          2027 KA KHATRA!
        </div>
        <div style="font-size:112px;font-weight:900;color:#ffffff;line-height:1.0;margin-top:16px;text-shadow:0 10px 0 #000,0 16px 36px rgba(0,0,0,0.95);-webkit-text-stroke:4px #000;">
          AAWAZ BHI <span style="color:#facc15;">FAKE?!</span>
        </div>
      </div>

      <div style="position:absolute;bottom:42px;right:56px;display:flex;align-items:center;gap:18px;">
        <div style="padding:14px 26px;background:#facc15;color:#05070d;font-size:34px;font-weight:900;border-radius:10px;border:3px solid #ffffff;box-shadow:0 14px 36px rgba(0,0,0,0.85);">
          3 SEC = AWAZ CLONE!
        </div>
        <div style="padding:14px 26px;background:rgba(7,12,24,0.92);color:#38bdf8;font-size:28px;font-weight:900;border-radius:10px;border:2px solid #38bdf8;box-shadow:0 14px 36px rgba(0,0,0,0.85);">
          MR MEER OFFICIAL
        </div>
      </div>
    </body></html>`);
    await page.screenshot({ path: params.thumbOutPath, type: 'jpeg', quality: 92 });
  } finally {
    await browser.close().catch(() => {});
  }

  return { watermarkPng, overlays, highlighters };
}

async function buildDhruvCompositedCutClip(params: {
  beat: BeatSpec;
  beatIdx: number;
  exactFrames: number;
  voiceDurSec: number;
  assets: DeepfakeAssets;
  watermarkPng: string;
  overlayPng?: string;
  highlighterPng?: string;
  assPath: string;
  outMp4: string;
}): Promise<void> {
  const {
    beat,
    beatIdx,
    exactFrames,
    voiceDurSec,
    assets,
    watermarkPng,
    overlayPng,
    highlighterPng,
    assPath,
    outMp4,
  } = params;
  const exactDurSec = exactFrames / FPS;

  const assText = generateAssSubtitles(
    [
      {
        startSec: 0.0,
        endSec: Math.min(exactDurSec - 0.05, voiceDurSec),
        text: beat.text,
      },
    ],
    W,
    H
  );
  await fs.writeFile(assPath, assText, 'utf8');
  const escapedAss = assPath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");

  const ffArgs: string[] = ['-y', '-threads', '2'];
  const fc: string[] = [];
  let inputIdx = 0;

  // Input 0: Base layer (fast animated 2080x1170 crop pan OR 1280x720 HD B-Roll Video)
  if (beat.mode === 'studio_host') {
    const dir = beatIdx % 2 === 0 ? 1 : -1;
    ffArgs.push('-loop', '1', '-r', String(FPS), '-t', exactDurSec.toFixed(3), '-i', assets.studioBg);
    const cropX = dir > 0 ? `min(156,12*t)` : `max(0,156-12*t)`;
    const cropY = `45+18*sin(t*0.35)`;
    fc.push(`[0:v]crop=${W}:${H}:x='${cropX}':y='${cropY}',setsar=1[vbase]`);
    inputIdx = 1;
  } else {
    const vidPath = assets.videos[beat.videoKey || 'vid_cyber_1'];
    const st = beat.clipStartSec ?? 0.5;
    ffArgs.push('-stream_loop', '-1', '-ss', st.toFixed(2), '-i', vidPath);
    const dimDark =
      beat.mode === 'paper_highlight'
        ? ':brightness=-0.22:contrast=1.10'
        : ':brightness=-0.06:contrast=1.10:saturation=1.08';
    fc.push(
      `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${FPS},eq=gamma=1.0${dimDark}[vbase]`
    );
    inputIdx = 1;
  }

  let cur = '[vbase]';

  // Layer 1 (Optional): Tactile Info / Newspaper / Graph Overlay Card
  if (overlayPng) {
    const ovIdx = inputIdx++;
    ffArgs.push('-loop', '1', '-r', String(FPS), '-t', exactDurSec.toFixed(3), '-i', overlayPng);
    const ovStart = 0.25;
    const ovEnd = Math.max(1.5, exactDurSec - 0.15);
    fc.push(`${cur}[${ovIdx}:v]overlay=0:0:enable='between(t,${ovStart.toFixed(2)},${ovEnd.toFixed(2)})'[vov]`);
    cur = '[vov]';
  }

  // Layer 2 (Optional): Dhruv Rathee Sweeping Red Highlighter Wipe on tight ~850x48 PNG
  if (highlighterPng && beat.highlighterKey && HL_BOXES[beat.highlighterKey]) {
    const hlIdx = inputIdx++;
    const box = HL_BOXES[beat.highlighterKey];
    ffArgs.push('-loop', '1', '-r', String(FPS), '-t', exactDurSec.toFixed(3), '-i', highlighterPng);
    fc.push(
      `[${hlIdx}:v]format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(gt(T,1.25)*lt(X,W*min(1,(T-1.25)/1.10)),alpha(X,Y),0)'[hl_anim]`
    );
    fc.push(`${cur}[hl_anim]overlay=${box.x}:${box.y}[vhl]`);
    cur = '[vhl]';
  }

  // Layer 3: Pre-scaled Masked Anonymous Anime Host Cutout
  const hostIdx = inputIdx++;
  const hostPath =
    beat.mode === 'studio_host'
      ? beat.hostSide === 'center'
        ? assets.hostCenterExplain
        : assets.hostAnchor[beat.hostPose]
      : assets.hostPip[beat.hostPose];

  ffArgs.push('-loop', '1', '-r', String(FPS), '-t', exactDurSec.toFixed(3), '-i', hostPath);
  if (beat.mode === 'studio_host') {
    const xExpr =
      beat.hostSide === 'center' ? `(W-w)/2` : beat.hostSide === 'right' ? `W-w-90` : `50`;
    const yExpr = `H-h+12+6*sin(t*2.1)`;
    fc.push(`${cur}[${hostIdx}:v]overlay=x='${xExpr}':y='${yExpr}'[vhost]`);
    cur = '[vhost]';
  } else {
    fc.push(`${cur}[${hostIdx}:v]overlay=x='24':y='H-h+8+4*sin(t*2.0)'[vhost]`);
    cur = '[vhost]';
  }

  // Layer 4: Subtle top-right watermark + crisp Roman Urdu captions (NO shade box!)
  const wmIdx = inputIdx++;
  ffArgs.push('-i', watermarkPng);
  fc.push(`${cur}[${wmIdx}:v]overlay=0:0[vwm]`);
  fc.push(`[vwm]ass='${escapedAss}',format=yuv420p[vout]`);

  ffArgs.push(
    '-filter_complex',
    fc.join(';'),
    '-map',
    '[vout]',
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
    '510k',
    '-bufsize',
    '1020k',
    '-video_track_timescale',
    '24000',
    outMp4
  );

  await runCmd('ffmpeg', ffArgs, 180000);
}

export async function produceDeepfakeLandscape(params: {
  job: ProductionJob;
  outputDir: string;
  workDir: string;
  updateJob: (progress: number, stage: string, message?: string) => void;
}): Promise<{ videoUrl: string; thumbnailUrl: string; downloadName: string; probe: ProductionJob['probe'] }> {
  const { job, outputDir, updateJob } = params;
  const workDir = `/tmp/mrmeer_deepfake_${job.id}`;
  await fs.mkdir(workDir, { recursive: true });

  try {
    const completedSteps: string[] = [];
    const completedBeats: number[] = [];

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
        targetDurationLabel: '8–10 minutes',
        routeEndpoint: '/api/render-deepfake-landscape',
        status,
        progress,
        stage,
        completedSteps: [...completedSteps],
        nextStep,
        beatCount: DOCUMENTARY_BEATS.length,
        completedBeats: [...completedBeats],
        workDir,
        seoPack: DEEPFAKE_SEO_PACK,
        ...extra,
        updatedAt: new Date().toISOString(),
      });
    };

    updateJob(6, 'Assets', 'Preparing Masked Anime Host cutouts, 12 HD clips & Dhruv-style Paper/UI SFX...');
    const assets = await prepareDeepfakeAssets(workDir);
    completedSteps.push('assets_verified');

    // 1. Synthesize / load cached deep baritone Charon Roman Urdu beats
    updateJob(10, 'Documentary Voice', `Synthesizing ${DOCUMENTARY_BEATS.length} pure Roman Urdu Charon male beats...`);
    const rawWavs = new Array<string>(DOCUMENTARY_BEATS.length);
    const rawDurs = new Array<number>(DOCUMENTARY_BEATS.length);

    for (let idx = 0; idx < DOCUMENTARY_BEATS.length; idx++) {
      const beat = DOCUMENTARY_BEATS[idx];
      const rawPath = path.join(workDir, `vo_raw_${String(idx).padStart(2, '0')}.wav`);
      const t0 = Date.now();
      const buf = await synthesizeVoiceWav({
        text: beat.text,
        voiceName: MR_MEER_LOCKED_SPEC.voiceName,
        style: MR_MEER_LOCKED_SPEC.voiceStyle,
      });
      await fs.writeFile(rawPath, buf);
      const dur = (await probeMedia(rawPath)).durationSec;
      rawWavs[idx] = rawPath;
      rawDurs[idx] = dur;
      completedBeats.push(idx);

      const pct = 12 + Math.round(((idx + 1) / DOCUMENTARY_BEATS.length) * 20);
      if ((idx + 1) % 3 === 0 || idx === DOCUMENTARY_BEATS.length - 1) {
        await pushCheckpoint('running', pct, 'Documentary Voice', `Roman Urdu male beats ${idx + 1}/${DOCUMENTARY_BEATS.length} ready`);
        updateJob(pct, 'Documentary Voice', `Roman Urdu male beats ${idx + 1}/${DOCUMENTARY_BEATS.length} ready`);
      }
      if (idx + 1 < DOCUMENTARY_BEATS.length && Date.now() - t0 > 900) {
        await new Promise((r) => setTimeout(r, 6500));
      }
    }
    completedSteps.push('voice_beats_ready');

    // Calibrate cleanly within 500s - 575s (8.33 min - 9.58 min) natural speaking tempo
    const rawSum = rawDurs.reduce((a, b) => a + b, 0);
    const chapterPauseSec = 0.75;
    const beatPauseSec = 0.34;
    let estimatedGaps = 1.2;
    for (let i = 1; i < DOCUMENTARY_BEATS.length; i++) {
      estimatedGaps +=
        DOCUMENTARY_BEATS[i].chapter !== DOCUMENTARY_BEATS[i - 1].chapter ? chapterPauseSec : beatPauseSec;
    }

    const minTargetVoice = 500 - estimatedGaps;
    const maxTargetVoice = 570 - estimatedGaps;
    let tempo = 1.0;
    if (rawSum > maxTargetVoice) tempo = Math.min(1.18, rawSum / maxTargetVoice);
    else if (rawSum < minTargetVoice) tempo = Math.max(0.94, rawSum / minTargetVoice);

    const normWavs: string[] = [];
    const beatVoiceDurs: number[] = [];
    const cutExactFrames: number[] = [];
    const timings: Array<{ startSec: number; endSec: number; cutDurSec: number; beat: BeatSpec }> = [];
    let frameCursor = 0;

    for (let i = 0; i < DOCUMENTARY_BEATS.length; i++) {
      const nw = path.join(workDir, `vo_norm_${String(i).padStart(2, '0')}.wav`);
      const dur = await normalizeBeatVoice(rawWavs[i], nw, tempo);
      normWavs.push(nw);
      beatVoiceDurs.push(dur);

      const nextBeat = DOCUMENTARY_BEATS[i + 1];
      const isLast = i === DOCUMENTARY_BEATS.length - 1;
      const isChapterTurn = nextBeat && nextBeat.chapter !== DOCUMENTARY_BEATS[i].chapter;
      const desiredSegDur = dur + (isLast ? 1.3 : isChapterTurn ? chapterPauseSec : beatPauseSec);
      const exactFrames = Math.max(24, Math.round(desiredSegDur * FPS));
      const exactCutDur = exactFrames / FPS;
      const startSec = frameCursor / FPS;

      cutExactFrames.push(exactFrames);
      timings.push({
        startSec,
        endSec: startSec + dur,
        cutDurSec: exactCutDur,
        beat: DOCUMENTARY_BEATS[i],
      });
      frameCursor += exactFrames;
    }

    const contentDurSec = frameCursor / FPS;
    const thumbFrames = Math.max(3, Math.round(MR_MEER_LOCKED_SPEC.endPortraitThumbnailSec * FPS));
    const totalDurSec = contentDurSec + thumbFrames / FPS;

    updateJob(
      36,
      'Audio Mix',
      `Mastering ${totalDurSec.toFixed(1)}s (${(totalDurSec / 60).toFixed(2)} min) Investigative BGM + Paper/Glitch/UI SFX + Charon voice...`
    );

    const voiceInputs = timings.map((t, idx) => ({ path: normWavs[idx], startSec: t.startSec, gain: 1.65 }));
    const sfxInputs: Array<{ path: string; startSec: number; gain: number }> = [];
    timings.forEach((t) => {
      if (t.beat.sfxOnStart) {
        sfxInputs.push({
          path: assets.sfx[t.beat.sfxOnStart],
          startSec: Math.max(0, t.startSec - 0.14),
          gain: 0.72,
        });
      }
      if (t.beat.sfxMid) {
        sfxInputs.push({
          path: assets.sfx[t.beat.sfxMid],
          startSec: Math.max(0, t.startSec + Math.min(4.5, t.cutDurSec * 0.45)),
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
    await buildDocumentaryMusicBed({
      mus188: assets.mus188,
      mus565: assets.mus565,
      mus615: assets.mus615,
      totalSec: totalDurSec,
      outWav: musicWav,
    });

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

    // 2. Render Dhruv-style Newspaper Cutouts, Red Highlighters & Masked Anime Host Thumbnail
    const safeSlug = `mr-meer-official-landscape-${job.id}`;
    const finalFilename = `${safeSlug}.mp4`;
    const thumbFilename = `${safeSlug}-thumb.jpg`;
    const finalOutPath = path.join(outputDir, finalFilename);
    const thumbOutPath = path.join(outputDir, thumbFilename);

    updateJob(44, 'Graphics & Thumbnail', 'Rendering torn-paper boards, red highlighter sweeps & Masked Anime Host Thumbnail...');
    const { watermarkPng, overlays, highlighters } = await renderDhruvGraphicsAndThumbnail({
      workDir,
      thumbOutPath,
      studioBg: assets.studioBg,
      cloneSplitImg: assets.cloneSplitImg,
      hostWarningPng: assets.hostRawWarning,
    });
    completedSteps.push('graphics_and_thumbnail_ready');
    await pushCheckpoint('running', 46, 'Compositing Clips', 'Compositing Masked Anime Host + motion graphics cuts');

    // 3. Encode all frame-locked 1080p cuts (2 parallel workers for 2x throughput)
    updateJob(48, 'Compositing Clips', `Compositing ${timings.length} Dhruv-style 1080p cuts with Masked Anime Host...`);
    const cutsDir = path.join(workDir, 'cuts');
    await fs.mkdir(cutsDir, { recursive: true });
    const cutFiles = new Array<string>(timings.length);

    for (let idx = 0; idx < timings.length; idx += 2) {
      const batch = [idx, idx + 1].filter((i) => i < timings.length);
      await Promise.all(
        batch.map(async (i) => {
          const beat = timings[i].beat;
          const outMp4 = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.mp4`);
          const assPath = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.ass`);
          await buildDhruvCompositedCutClip({
            beat,
            beatIdx: i,
            exactFrames: cutExactFrames[i],
            voiceDurSec: beatVoiceDurs[i],
            assets,
            watermarkPng,
            overlayPng: beat.overlayKey ? overlays[beat.overlayKey] : undefined,
            highlighterPng: beat.highlighterKey ? highlighters[beat.highlighterKey] : undefined,
            assPath,
            outMp4,
          });
          cutFiles[i] = outMp4;
        })
      );

      const doneCount = Math.min(timings.length, idx + 2);
      const pct = 48 + Math.round((doneCount / timings.length) * 46);
      updateJob(pct, 'Compositing Clips', `Composited ${doneCount}/${timings.length} 1080p Dhruv-style cuts`);
      if (doneCount % 4 === 0 || doneCount === timings.length) {
        await pushCheckpoint('running', pct, 'Compositing Clips', `Composited ${doneCount}/${timings.length} cuts`);
      }
    }

    // Append final 3-frame Thumbnail shot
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
      'superfast',
      '-crf',
      '18',
      '-video_track_timescale',
      '24000',
      thumbClipMp4,
    ]);
    cutFiles.push(thumbClipMp4);

    // 4. Lossless concat + compact AAC mux
    updateJob(96, 'Final Mux', 'Muxing lossless 1080p H.264 stream with mastered audio...');
    const concatListPath = path.join(workDir, 'cuts_concat.txt');
    await fs.writeFile(
      concatListPath,
      cutFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'),
      'utf8'
    );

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
    if (probe.videoCodec !== 'h264' || probe.audioCodec !== 'aac' || probe.durationSec < 480) {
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
      `Rendered ${probe.durationSec.toFixed(1)}s (${(probe.durationSec / 60).toFixed(2)}m) 1920x1080 Dhruv-Style Masked Anime Documentary (100% Roman Urdu + Charon Male Voice + Paper/Red-Highlighter/Map Motion + High-CTR Thumbnail).`
    );

    return {
      videoUrl: `/outputs/${finalFilename}`,
      thumbnailUrl: `/outputs/${thumbFilename}`,
      downloadName: finalFilename,
      probe,
    };
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
