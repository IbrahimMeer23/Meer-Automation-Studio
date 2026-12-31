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

let cachedGuruTtsClient: GoogleGenAI | null = null;
function getGuruTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is missing.');
  if (!cachedGuruTtsClient) {
    cachedGuruTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedGuruTtsClient;
}

export const FAKE_GURU_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'Fake Online Wealth Gurus Exposé: Course Becho, Crorepati Bano? — Internet Ke Jhoote Millionaires Ka Asli Business Model!',
    '95% Log KHARAB! Rented Lambo, Fake Private Jet & $10,000 Course Scam Exposed | Mr Meer Official',
    'Instagram Reels Par "Comment GOLD" Ka Asli Jaal — FTC Report & Crypto VIP Groups Ka Sach!',
  ],
  description:
    'Raat ke do baje aap Instagram Reels ya YouTube Shorts scroll kar rahe hote hain — aur achanak screen par ek chamakti hui Lamborghini, ek private jet aur pachaas hazar dollar mahana ka screenshot aata hai! Aaj ki is special Mr Meer Official investigative documentary mein hum expose kar rahe hain Fake Online Wealth Gurus ka poora arbon dollar business model: Dubai aur Miami ke hourly supercar aur warehouse private jet sets ka sach, browser Inspect Element aur ClickFunnels Two Comma Club trophies ka khel, "Comment GOLD" se $10,000 "Done-For-You AI Store" tak ka Pain Funnel, FTC aur FBI ke $5.7 Billion se $8.6 Billion online investment fraud reports, aur Pakistan wa India ke students ko bachane ke 5 pakkay Red Flags!\n\nKya aapko bhi kabhi aise "30 din mein ameer bano" wale ads ya Telegram VIP crypto groups ke messages aaye hain? Comment mein zaroor batayein aur Mr Meer Official ko SUBSCRIBE karein!\n\n#FakeGurusExposed #CourseScam #MrMeerOfficial #DropshippingTruth #CryptoScamUrdu #RomanUrduDocumentary #OnlineScamAlert',
  tags: 'mr meer official, fake wealth gurus exposed urdu, course becho crorepati bano, rented lamborghini scam, fake dropshipping course truth, ftc automated store scam, comment gold instagram scam, telegram crypto vip group scam, online earning scam pakistan india, dhruv rathee style documentary roman urdu',
  hashtags: ['#FakeGurusExposed', '#CourseScam', '#MrMeerOfficial', '#OnlineScamAlert', '#RomanUrduDocumentary'],
  pinnedComment:
    'Aapko bhi kabhi Instagram ya YouTube par "Comment GOLD / MONEY" aur 30 din mein lakhpati banne wale ads aaye hain? Kya aapke kisi dost ke paise kisi VIP group ya course mein doobay? Comment mein apna tajurba batayein taake baaki log bach sakein!',
};

export type HostPoseKey = 'explain' | 'warning' | 'think';
type BeatKind = 'ae_motion' | 'montage' | 'studio_host';

type AeSceneId =
  | 'ae_guru_cold_open_hud'
  | 'ae_rented_illusion_breakdown'
  | 'ae_upsell_funnel_pyramid'
  | 'ae_ftc_paper_proof'
  | 'ae_95_percent_fail_chart'
  | 'ae_global_scam_map'
  | 'ae_psychology_dopamine_trap'
  | 'ae_5_red_flags_playbook';

export type MediaVisualKey =
  | 'vid_scroll_1'
  | 'vid_money_1'
  | 'vid_graph_1'
  | 'vid_phone_1'
  | 'vid_phone_2'
  | 'vid_bank_1'
  | 'vid_crowd_1'
  | 'vid_typing_1'
  | 'vid_edit_1'
  | 'vid_camera_1'
  | 'vid_cyber_1'
  | 'vid_studio_1'
  | 'vid_server_2'
  | 'vid_city_hd'
  | 'ai_thumb_hero'
  | 'ai_rented_set'
  | 'ai_fake_laptop'
  | 'ai_funnel_trap'
  | 'ai_victim_room'
  | 'ai_creator_burnout';

export type SfxKey =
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

// 26 tightly scripted, investigative Exposé beats (~8.5–9.2 min, 100% Pure Pakistani Roman Urdu)
const DOCUMENTARY_BEATS: BeatSpec[] = [
  // COLD OPEN (0:00 - 0:46) — In-Media-Res hook, zero channel intro first!
  {
    id: 'b01_cold_open',
    chapter: 'COLD OPEN',
    text: 'Raat ke do baje aap thak haar kar bister par mobile chalate hain, aur achanak ek Reel samne aati hai: chamakti hui sunehri Lamborghini, ek private jet ki seat, aur laptop par pachaas hazar dollar mahana ka hara profit graph! Woh ladka aapki aankhon mein aankhein daal kar kehta hai: tum abhi tak nau se paanch ki ghulami kyun kar rahe ho?',
    kind: 'ae_motion',
    aeScene: 'ae_guru_cold_open_hud',
    sfxOnStart: 'tick',
    sfxMid: 'bass_drop',
  },
  {
    id: 'b02_cold_open_twist',
    chapter: 'COLD OPEN',
    text: 'Aur phir aata hai wohi jaadui joomla: neeche Comment GOLD likho aur main tumhein apna secret formula bhejunga! Lekin rukiyay — kya yeh internet ke jhoote millionaires waqai trading ya dropshipping se ameer hue hain, ya unka asli business model sirf aapko apna mehnga course bechna hai? Aaj Mr Meer Official par hum is poore scam ko be-naqaab karne ja rahe hain!',
    kind: 'montage',
    montageShots: [
      { key: 'ai_thumb_hero', zoomMode: 'crash' },
      { key: 'ai_rented_set', zoomMode: 'in' },
      { key: 'ai_fake_laptop', zoomMode: 'in' },
    ],
    sfxOnStart: 'riser',
    sfxMid: 'shutter',
  },

  // ACT 1 — THE RENTED LIFESTYLE ILLUSION
  {
    id: 'b03_rented_empire_set',
    chapter: '01 · KIRAYE KI AMEERI KA SACH',
    text: 'Is poore khel ki sabse pehli seedhi hai kiraye ki ameeri, jisse internet ki duniya mein Fake It Till You Sell It kaha jata hai. Dubai aur Miami mein darjanon aisi rental agencies maujood hain jo ghante ke hisab se Lamborghini, McLaren aur Rolls-Royce sirf video shoot karne ke liye deti hain — aur ek aadmi sirf do sau dollar de kar mahine bhar ki tees Reels ek hi din mein record kar leta hai!',
    kind: 'montage',
    montageShots: [
      { key: 'ai_rented_set', zoomMode: 'in' },
      { key: 'vid_city_hd', zoomMode: 'crash', startSec: 1.0 },
      { key: 'vid_camera_1', zoomMode: 'in', startSec: 1.0 },
    ],
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'shutter',
  },
  {
    id: 'b04_fake_jet_studio',
    chapter: '01 · KIRAYE KI AMEERI KA SACH',
    text: 'Is se bhi bada mazaak woh private jets hain jinmein baith kar yeh gurus coffee peetay hue gyan baantte hain. Haqeeqat mein aise kai luxury warehouse studios hain jahan ek khali hangar ke andar private jet ka nakli hissa bana hota hai! Sirf sau dollar ghanta de kar wahan lighting lagayi jati hai, aur aap samajhte hain ke yeh shakhs Dubai se London ud raha hai!',
    kind: 'studio_host',
    hostPose: 'warning',
    kineticBadge: { top: 'HOURLY STUDIO SET', main: '$100 PRIVATE JET', accent: 'ZAMEEN PAR KHADA HANGAR' },
    sfxOnStart: 'pop',
    sfxMid: 'glitch',
  },
  {
    id: 'b05_rented_math_ae',
    chapter: '01 · KIRAYE KI AMEERI KA SACH',
    text: 'Zara is kiraye ki hisab-kitab par nazar daalein: teen sau dollar ki rental car, sau dollar ka nakli jet studio, aur paanch sau dollar ki rental Rolex ghadi — yani kul ek hazar dollar ke kharche mein aisa shandar dikhawa tayyar ho jata hai jisse dekh kar hazaron naujawan unhein asli arab-pati maan baithte hain!',
    kind: 'ae_motion',
    aeScene: 'ae_rented_illusion_breakdown',
    sfxOnStart: 'slide',
    sfxMid: 'select',
  },
  {
    id: 'b06_inspect_element_scam',
    chapter: '01 · KIRAYE KI AMEERI KA SACH',
    text: 'Lekin un laptop screens par dikhne wale pachaas hazar aur do lakh dollar ke Shopify ya Stripe payouts kahan se aate hain? Iske do saste tareeqe hain: pehla, browser par right-click karke Inspect Element kholna aur kisi bhi zero number ko badal kar ek lakh dollar likh dena! Doosra, khud apne hi doosre credit card se nakli order chalana taake dashboard hara dikhai de!',
    kind: 'montage',
    montageShots: [
      { key: 'ai_fake_laptop', zoomMode: 'crash' },
      { key: 'vid_typing_1', zoomMode: 'in', startSec: 1.5 },
      { key: 'vid_graph_1', zoomMode: 'out', startSec: 1.0 },
    ],
    sfxOnStart: 'glitch',
    sfxMid: 'typewriter',
  },
  {
    id: 'b07_two_comma_trophy',
    chapter: '01 · KIRAYE KI AMEERI KA SACH',
    text: 'Aur dosto, aapne aksar unke peeche shelf par chamakti hui black ya gold plaques dekhi hongi jisse Two Comma Club award kaha jata hai. Aam viewer sochta hai ke yeh kisi business university ka inaam hai — jabke asli sach yeh hai ke woh trophy kisi e-commerce kamyabi par nahi, balki ClickFunnels software ke zariye ek million dollar ke courses ya funnels bechne par milti hai!',
    kind: 'studio_host',
    hostPose: 'explain',
    kineticBadge: { top: 'TROPHY KA RAAZ', main: 'COURSE REVENUE', accent: 'ASLI BUSINESS NAHI' },
    sfxOnStart: 'impact',
    sfxMid: 'select',
  },

  // ACT 2 — THE PAIN FUNNEL & UPSELL MATRIX
  {
    id: 'b08_comment_gold_bait',
    chapter: '02 · PAIN FUNNEL AUR MEHNGE UPSELLS',
    text: 'Jab aap ek baar unki chaukachaund lifestyle se mutasir ho jate hain, toh ab shuru hota hai asal shikar, jisse marketing ki zuban mein Pain Funnel kaha jata hai! Jaise hi aap unki Reel ke neeche Comment GOLD ya MONEY likhte hain, ek automated bot turant aapke inbox mein ek muft webinar ya free blueprint ka link bhej deta hai.',
    kind: 'montage',
    montageShots: [
      { key: 'vid_scroll_1', zoomMode: 'crash', startSec: 1.0 },
      { key: 'vid_phone_1', zoomMode: 'in', startSec: 1.0 },
      { key: 'ai_funnel_trap', zoomMode: 'in' },
    ],
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'pop',
  },
  {
    id: 'b09_webinar_illusion',
    chapter: '02 · PAIN FUNNEL AUR MEHNGE UPSELLS',
    text: 'Woh webinar jisse aapko Live Workshop bataya jata hai, haqeeqat mein mahinon pehle record ki gayi ek pre-recorded video hoti hai! Screen par nakli chat messages chalte hain ke dekho Ahmed ne join kar liya, Ali ne payment kar di — aur aapke samne sirf pachaas minute ka ek fake countdown timer chalta hai taake aap sochein bina jaldi faisla kar lein.',
    kind: 'studio_host',
    hostPose: 'warning',
    kineticBadge: { top: 'LIVE WEBINAR JHOOT', main: 'PRE-RECORDED', accent: 'NAKLI CHAT + TIMER' },
    sfxOnStart: 'tick',
    sfxMid: 'glitch',
  },
  {
    id: 'b10_upsell_pyramid_ae',
    chapter: '02 · PAIN FUNNEL AUR MEHNGE UPSELLS',
    text: 'Ab dekhiye woh chaar manzila seedhi jahan aapka batwa khali kiya jata hai! Pehle aapko sirf saat ya sattais dollar ki sasti PDF bech kar aapka card number liya jata hai. Phir char sau satanwe dollar ka video course aata hai. Jab us se kamai nahi hoti toh kehte hain do hazar nau sau satanwe dollar ka VIP Inner Circle lo — aur aakhir mein das hazar dollar ka Done-For-You AI Store offer kiya jata hai!',
    kind: 'ae_motion',
    aeScene: 'ae_upsell_funnel_pyramid',
    sfxOnStart: 'riser',
    sfxMid: 'bass_drop',
  },
  {
    id: 'b11_ftc_paper_proof',
    chapter: '02 · PAIN FUNNEL AUR MEHNGE UPSELLS',
    text: 'Aur yeh koi kahani nahi, balki America ke sabse bade consumer idaray Federal Trade Commission yani FTC ke kanooni dastavezat iska saboot hain! FTC ne kayi aise automated e-commerce aur AI store gurus par chhapay maare jo har buyer se das se pachees hazar dollar wasool kar ke kehte the ke hum aapka store khud chalayenge — aur baad mein pata chala ke unmein se lagbhag har store poora nuksan mein doob gaya!',
    kind: 'ae_motion',
    aeScene: 'ae_ftc_paper_proof',
    sfxOnStart: 'paper',
    sfxMid: 'typewriter',
  },
  {
    id: 'b12_you_are_the_product',
    chapter: '02 · PAIN FUNNEL AUR MEHNGE UPSELLS',
    text: 'Yahin par aapko ek sabse kadwi haqeeqat samajhni hogi: agar kisi shakhs ke paas waqai rozana paanch hazar dollar kamane wala koi khufiya AI trading bot ya dropshipping machine hoti, toh woh chalis dollar mein aapko apna muqabala kyun sikhata? Jawaab seedha hai: uska asli product dropshipping nahi hai — uska asli product aap aur aapki course fees hai!',
    kind: 'studio_host',
    hostPose: 'think',
    kineticBadge: { top: 'ASLI BUSINESS MODEL', main: 'AAP PRODUCT HAIN', accent: 'SKILL NAHI · COURSE SALE' },
    sfxOnStart: 'impact',
    sfxMid: 'boom',
  },
  {
    id: 'b13_affiliate_commission_chain',
    chapter: '02 · PAIN FUNNEL AUR MEHNGE UPSELLS',
    text: 'Aur kahani sirf course ki fees par khatam nahi hoti! Har video ke neeche woh aapko apna affiliate link dete hain ke is broker par account banao ya yeh mehnge software khareedo. Jab aap pehli trade mein apne paanch sau dollar har jate hain, tab bhi us broker aur software company se us guru ke account mein mota commission chala jata hai!',
    kind: 'montage',
    montageShots: [
      { key: 'vid_money_1', zoomMode: 'crash', startSec: 1.0 },
      { key: 'vid_bank_1', zoomMode: 'in', startSec: 1.5 },
      { key: 'vid_server_2', zoomMode: 'out', startSec: 1.5 },
    ],
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'shutter',
  },

  // ACT 3 — THE 95% FAILURE DATA & CRYPTO VIP TRAPS
  {
    id: 'b14_95_percent_failure_chart',
    chapter: '03 · NABBE SE PACHANWE FEESAD NAKAMI KA DATA',
    text: 'Chaliye ab jazbaat se nikal kar thande numbers dekhte hain. Independent consumer audits aur regulatory reports batati hain ke online get-rich-quick dropshipping aur paid trading courses khareedne wale nabbe se pachanwe feesad log kabhi itna munafa bhi nahi kamate ke apne course aur ads ke paise wapas nikal sakein! Sirf teen se paanch feesad log break-even tak pahunchte hain.',
    kind: 'ae_motion',
    aeScene: 'ae_95_percent_fail_chart',
    sfxOnStart: 'slide',
    sfxMid: 'bass_drop',
  },
  {
    id: 'b15_hidden_costs_trap',
    chapter: '03 · NABBE SE PACHANWE FEESAD NAKAMI KA DATA',
    text: 'Iski wajah yeh hai ke Reel par toh woh sirf ek lakh dollar ki gross sale dikhate hain, magar uske peeche chhupe asali kharche kabhi nahi batate: tees hazar dollar ke Facebook ads, pachees hazar ka samaan, das hazar ke customer refunds aur payment gateway chargebacks, aur akhir mein ad account block ho jana! Yani gross revenue bada dikhta hai, magar jeb se paisa ja raha hota hai.',
    kind: 'montage',
    montageShots: [
      { key: 'vid_graph_1', zoomMode: 'crash', startSec: 1.0 },
      { key: 'vid_edit_1', zoomMode: 'in', startSec: 1.0 },
      { key: 'ai_fake_laptop', zoomMode: 'out' },
    ],
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'glitch',
  },
  {
    id: 'b16_crypto_telegram_dump',
    chapter: '03 · NABBE SE PACHANWE FEESAD NAKAMI KA DATA',
    text: 'Isi dhandhe ka sabse khatarnak naya roop ab Telegram aur WhatsApp ke paid Crypto VIP Signal Groups ban chuke hain. Yeh gurus pehle chुपke se ek sasta meme coin khareed lete hain, phir apne hazaron VIP group members ko message bhejte hain ke abhi khareedo, yeh coin chand ghanton mein chaand par jane wala hai!',
    kind: 'montage',
    montageShots: [
      { key: 'vid_phone_2', zoomMode: 'crash', startSec: 1.0 },
      { key: 'vid_cyber_1', zoomMode: 'in', startSec: 1.5 },
      { key: 'vid_crowd_1', zoomMode: 'in', startSec: 1.0 },
    ],
    sfxOnStart: 'glitch',
    sfxMid: 'riser',
  },
  {
    id: 'b17_exit_liquidity_truth',
    chapter: '03 · NABBE SE PACHANWE FEESAD NAKAMI KA DATA',
    text: 'Jaise hi hazaron aam naujawan apni jama-poonji us coin mein lagate hain, qeemat achanak upar jati hai — aur wahi guru apna poora hissa bech kar munafa nikal leta hai! Market aglay hi second crash ho jati hai aur students sirf uski Exit Liquidity ban kar reh jate hain. Pata hai baad mein guru kya kehta hai? Tumne stop-loss theek nahi lagaya tha!',
    kind: 'studio_host',
    hostPose: 'warning',
    kineticBadge: { top: 'CRYPTO VIP TRAP', main: 'EXIT LIQUIDITY', accent: 'PUMP AND DUMP KHEL' },
    sfxOnStart: 'impact',
    sfxMid: 'boom',
  },
  {
    id: 'b18_global_scam_map_fbi',
    chapter: '03 · NABBE SE PACHANWE FEESAD NAKAMI KA DATA',
    text: 'Aur is aalami jaal ka size sun kar aap hairan reh jayenge: FBI aur FTC ke taaza adad-o-shumar ke mutabiq online investment aur social media wealth scams ka nuqsaan saalana paanch point saat billion se aath point chhe billion dollar se tajawuz kar chuka hai! Dubai ke luxury sets se chalne wale yeh campaigns ab seedha Pakistan aur India ke croreon smartphones ko nishana bana rahe hain.',
    kind: 'ae_motion',
    aeScene: 'ae_global_scam_map',
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'select',
  },

  // ACT 4 — PSYCHOLOGY TRAP & PAKISTAN/INDIA YOUTH SHIELD
  {
    id: 'b19_student_3am_reality',
    chapter: '04 · HAMARE NAUJAWANON KI HAQEEQAT',
    text: 'Sabse zyada dil dukhne wali baat tab hoti hai jab Pakistan aur India ke chhote shehron ke students, jin par pehle hi mehangai aur berozgari ka bojh hai, woh ghar walon se udhaar le kar ya apni university ki fees se pachees hazar aur pachaas hazar rupay EasyPaisa ya bank transfer kar ke aise Mentor VIP groups khareed lete hain — aur teen mahine baad unke haath mein sirf mayusi aati hai.',
    kind: 'montage',
    montageShots: [
      { key: 'ai_victim_room', zoomMode: 'in' },
      { key: 'ai_creator_burnout', zoomMode: 'out' },
      { key: 'vid_phone_1', zoomMode: 'in', startSec: 2.0 },
    ],
    sfxOnStart: 'riser',
    sfxMid: 'shutter',
  },
  {
    id: 'b20_psychology_fomo_shame',
    chapter: '04 · HAMARE NAUJAWANON KI HAQEEQAT',
    text: 'Aakhir padhay-likhay log bhi is jaal mein kyun phans jate hain? Iske peeche chaar gehray psychological hathiyar hain: pehla FOMO yani waqt nikal jane ka dar; doosra nakli Scarcity ke sirf do seats baqi hain; teesra Shame Framing ke agar tumne yeh nahi liya toh sari zindagi gareeb reh jaoge; aur chautha Survivorship Bias jahan sirf ek kamyab screenshot dikha kar hazaron nakamiyan chhupa di jati hain!',
    kind: 'ae_motion',
    aeScene: 'ae_psychology_dopamine_trap',
    sfxOnStart: 'tick',
    sfxMid: 'glitch',
  },
  {
    id: 'b21_real_vs_fake_guru',
    chapter: '04 · HAMARE NAUJAWANON KI HAQEEQAT',
    text: 'Yaad rakhiye, jo log sach mein software engineering, high-level trading, video editing ya e-commerce brands chala kar karodon kama rahe hain, unke paas har roz Instagram par shirtless ho kar ya rented Lamborghini ke bonnet par baith kar aapko mintein karne ka waqt hi nahi hota! Asli karobari khamoshi se apni system build karte hain.',
    kind: 'studio_host',
    hostPose: 'explain',
    kineticBadge: { top: 'REALITY CHECK', main: 'SILENT BUILDERS', accent: 'ASLI HUNAR DIKHAWA NAHI' },
    sfxOnStart: 'slide',
    sfxMid: 'select',
  },
  {
    id: 'b22_five_red_flags_playbook',
    chapter: '04 · HAMARE NAUJAWANON KI HAQEEQAT',
    text: 'Is liye kisi bhi online mentor ko ek rupiya dene se pehle yeh paanch pakkay Red Flags zaroor check karein! Pehla: kya woh sirf screenshot dikha raha hai ya verified company aur tax proof? Doosra: uski asli kamai kaam se hai ya course bechne se? Teesra: kya wahan sirf aaj raat barah baje khatam hone wala nakli countdown hai? Chautha: kya clear refund policy hai? Aur paanchwa: Google par uske naam ke saath Scam ya FTC report likh kar zaroor search karein!',
    kind: 'ae_motion',
    aeScene: 'ae_5_red_flags_playbook',
    sfxOnStart: 'impact',
    sfxMid: 'select',
  },
  {
    id: 'b23_free_real_learning',
    chapter: '04 · HAMARE NAUJAWANON KI HAQEEQAT',
    text: 'Agar aapko waqai digital marketing, coding, AI tools ya freelancing seekhni hai, toh duniya ka behtareen ilm aaj bhi official documentation, university lectures aur be-shumar free platforms par bilkul muft maujood hai. Faraq sirf itna hai ke asli hunar seekhne mein cheh se barah mahine ki sakht mehnat lagti hai — aur koi bhi shortcut aapko tees din mein lakhpati nahi bana sakta.',
    kind: 'montage',
    montageShots: [
      { key: 'vid_studio_1', zoomMode: 'in', startSec: 1.0 },
      { key: 'vid_typing_1', zoomMode: 'crash', startSec: 3.0 },
      { key: 'vid_camera_1', zoomMode: 'out', startSec: 2.0 },
    ],
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'chime',
  },

  // ACT 5 — FINAL VERDICT & MR MEER OFFICIAL CTA
  {
    id: 'b24_illusion_breaks',
    chapter: '05 · AAPKA FAISLA AUR MR MEER OFFICIAL',
    text: 'Toh dosto, agli baar jab aapki feed par koi banda kiraye ki gadi aur nakli laptop profit dikha kar kahe ke Comment GOLD aur apni zindagi badlo — toh aapke dimag mein foran is documentary ka poora business model ghoom jana chahiye! Aap kisi ke course funnel ka shikar banne ke liye nahi, balki apni mehnat se asli hunar banane ke liye paida hue hain.',
    kind: 'montage',
    montageShots: [
      { key: 'ai_thumb_hero', zoomMode: 'crash' },
      { key: 'ai_victim_room', zoomMode: 'out' },
      { key: 'ai_rented_set', zoomMode: 'out' },
    ],
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'chime',
  },
  {
    id: 'b25_honest_reflection',
    chapter: '05 · AAPKA FAISLA AUR MR MEER OFFICIAL',
    text: 'Ek aakhri sach hamesha yaad rakhiyega: jab online duniya mein koi cheez bilkul muft ya had se zyada aasaan lage, aur aap se kaha jaye ke bina kisi tajarbay ke mahana lakhon kamao — toh samajh jayein ke wahan sone ki kaan nahi, balki aapki jeb se paisa nikalne ka ek naya jaal bichhaya gaya hai.',
    kind: 'studio_host',
    hostPose: 'think',
    kineticBadge: { top: 'GOLDEN RULE', main: '30-DAY MYTH', accent: 'ASLI HUNAR TIME LETA HAI' },
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'select',
  },
  {
    id: 'b26_final_cta',
    chapter: '05 · AAPKA FAISLA AUR MR MEER OFFICIAL',
    text: 'Ab aakhir mein aapke liye ek honest sawal: kya aapki feed par bhi rozana aise Comment GOLD ya tees din mein ameer banne wale ads aate hain — aur kya aapke kisi jaanne wale ne kabhi aise kisi course ya Telegram VIP group mein paise gawaye hain? Neeche comment mein zaroor batayein taake doosre log bach sakein, video ko like karein, aur aisi hi sachchi documentaries ke liye Mr Meer Official ko subscribe zaroor karein!',
    kind: 'studio_host',
    hostPose: 'warning',
    kineticBadge: { top: 'MR MEER OFFICIAL', main: 'COMMENT KAREIN', accent: 'LIKE & SUBSCRIBE' },
    sfxOnStart: 'chime',
    sfxMid: 'select',
  },
];

export interface PreparedAssets {
  mus188: string;
  mus565: string;
  mus615: string;
  sfx: Record<SfxKey, string>;
  mediaPaths: Record<MediaVisualKey, string>;
  studioBgPan: string;
  hostAnchor: Record<HostPoseKey, string>;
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

let geminiTtsQuotaBlockedUntil = 0;

export async function batchPrepareUrduTexts(texts: string[]): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  if (texts.length === 0) return result;
  const cleaned = texts.map((t) => t.replace(/\s+/g, ' ').trim());
  if (Date.now() < geminiTtsQuotaBlockedUntil) {
    for (const t of cleaned) result[t] = t.replace(/\bMr Meer Official\b/gi, 'Mister Meer Official');
    return result;
  }
  try {
    const ai = getGeminiClient();
    const numbered = cleaned
      .map((t, i) => `[${i}] ${t.replace(/\bMr Meer Official\b/gi, 'Mister Meer Official')}`)
      .join('\n');
    const resp = await Promise.race([
      ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Convert each numbered Pakistani Roman Urdu documentary line into crisp, natural Pakistani Urdu script (اردو) for an expressive male narrator.
RULES:
1. Return ONLY JSON array of strings matching input order and exact length ${cleaned.length}.
2. Keep English proper nouns, numbers, dates & brand names in English Latin letters ("Mister Meer Official", "Balochistan", "Gwadar", "DNA", "Lamborghini", "Instagram", "YouTube", "FTC", "FBI", "Oman", "Zanzibar") and NEVER add parentheses.
3. Use natural Urdu punctuation (، ؟ ۔).

Lines:
${numbered}`,
        config: { responseMimeType: 'application/json' },
      }),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error('Batch translit timeout')), 28000)),
    ]);
    const parsed = JSON.parse((resp.text ?? '[]').trim());
    if (Array.isArray(parsed)) {
      cleaned.forEach((orig, idx) => {
        const val = typeof parsed[idx] === 'string' ? parsed[idx].replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim() : '';
        result[orig] = val || orig.replace(/\bMr Meer Official\b/gi, 'Mister Meer Official');
      });
      return result;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/429|RESOURCE_EXHAUSTED|quota|limit:\s*0/i.test(msg)) {
      geminiTtsQuotaBlockedUntil = Date.now() + 8 * 60 * 1000;
    }
  }
  for (const t of cleaned) {
    if (!result[t]) result[t] = t.replace(/\bMr Meer Official\b/gi, 'Mister Meer Official');
  }
  return result;
}

async function synthesizeZeroQuotaUrduFallbackWav(spokenText: string, cacheKey: string): Promise<Buffer> {
  const clean = spokenText.replace(/\s+/g, ' ').trim();
  const sentences = clean.split(/(?<=[۔.!?،,])\s+/);
  const chunks: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if ((cur + ' ' + s).trim().length <= 165) cur = (cur + ' ' + s).trim();
    else {
      if (cur) chunks.push(cur);
      if (s.length <= 165) cur = s;
      else {
        const words = s.split(/\s+/);
        cur = '';
        for (const w of words) {
          if ((cur + ' ' + w).trim().length <= 165) cur = (cur + ' ' + w).trim();
          else { if (cur) chunks.push(cur); cur = w; }
        }
      }
    }
  }
  if (cur) chunks.push(cur);

  const tmpDir = path.join('/tmp', `gtts_fb_${cacheKey}`);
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
      if (!res.ok) throw new Error(`Zero-quota Urdu TTS HTTP ${res.status}`);
      const mp3Buf = Buffer.from(await res.arrayBuffer());
      if (mp3Buf.length < 256) continue;
      const p = path.join(tmpDir, `c_${i}.mp3`);
      await fs.writeFile(p, mp3Buf);
      mp3Paths.push(p);
    }
    if (mp3Paths.length === 0) throw new Error('Zero-quota Urdu TTS returned empty audio');
    const listPath = path.join(tmpDir, 'list.txt');
    await fs.writeFile(listPath, mp3Paths.map((p) => `file '${p}'`).join('\n'), 'utf8');
    const outWav = path.join(tmpDir, 'out.wav');
    await runCmd('ffmpeg', [
      '-y',
      '-threads',
      '2',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      listPath,
      '-af',
      'rubberband=pitch=0.72:tempo=1.06:pitchq=quality:transients=crisp,aresample=24000',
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

export async function synthesizeUniformBaritoneWav(
  romanUrduText: string,
  preTranslatedUrdu?: string
): Promise<{ buf: Buffer; fromCache: boolean; usedFallback?: boolean }> {
  const cleanText = romanUrduText.replace(/\s+/g, ' ').trim();
  const cacheDir = path.resolve(process.cwd(), '.work', '.guru_tts_cache');
  await fs.mkdir(cacheDir, { recursive: true });
  const cacheKey = crypto.createHash('sha1').update(`guru_charon_v1|${cleanText}`).digest('hex');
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

  let urduText = (preTranslatedUrdu || cleanText).replace(/\bMr Meer Official\b/gi, 'Mister Meer Official');
  if (!preTranslatedUrdu && Date.now() >= geminiTtsQuotaBlockedUntil) {
    try {
      const ai = getGeminiClient();
      const resp = await Promise.race([
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: `Convert this Pakistani Roman Urdu documentary script into crisp, natural Pakistani Urdu script (اردو) for an expressive human male Pakistani voice narrator.
STRICT RULES:
1. Output ONLY the final spoken text — NO explanations, NO parentheses, NO duplicate translations (NEVER write both "Dropshipping (ڈراپ شپنگ)" — write each term ONCE!).
2. Keep English finance/tech/brand words cleanly in English Latin letters inside the Urdu sentence so pronunciation sounds like an educated Pakistani documentary creator: "Instagram", "Reels", "YouTube Shorts", "Lamborghini", "McLaren", "Rolls-Royce", "Rolex", "Shopify", "Stripe", "Inspect Element", "ClickFunnels", "Two Comma Club", "Comment GOLD", "MONEY", "Live Workshop", "VIP", "Inner Circle", "Done-For-You AI Store", "FTC", "Federal Trade Commission", "FBI", "Telegram", "WhatsApp", "Crypto", "Dropshipping", "Exit Liquidity", "FOMO", "Scarcity", "Shame Framing", "Survivorship Bias", "Facebook ads", "EasyPaisa", "Google", "Scam", "Red Flags", "Mister Meer Official" (NEVER transliterate Mister Meer into Urdu!), "like", "subscribe", "comment", "affiliate link", "software", "webinar", "countdown timer", "chargebacks".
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
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/429|RESOURCE_EXHAUSTED|quota|limit:\s*0/i.test(msg)) {
        geminiTtsQuotaBlockedUntil = Date.now() + 8 * 60 * 1000;
      }
    }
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

  const ttsAi = getGuruTtsClient();
  const models: Array<{ model: string; supportsStyle: boolean }> = [
    { model: 'gemini-3.8-flash-tts', supportsStyle: true },
    { model: 'gemini-3.8-flash-lite-tts', supportsStyle: true },
    { model: 'gemini-2.5-flash-preview-tts', supportsStyle: false },
  ];

  let rawAudioBuf: Buffer | null = null;
  let lastErr: unknown = null;
  let quotaHitCount = 0;

  if (Date.now() >= geminiTtsQuotaBlockedUntil) {
    for (const cfg of models) {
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
          new Promise<never>((_, rej) => setTimeout(() => rej(new Error(`${cfg.model} timeout`)), 24000)),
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
        console.warn(`[GURU-TTS] ${cfg.model} skipped: ${msg.slice(0, 120)}`);
        if (/429|RESOURCE_EXHAUSTED|GenerateRequestsPerDay|limit:\s*0|quota/i.test(msg)) {
          quotaHitCount += 1;
          if (quotaHitCount >= models.length) {
            geminiTtsQuotaBlockedUntil = Date.now() + 2 * 60 * 1000;
            break;
          }
        }
      }
    }
  }

  // Fallback via Gemini 4 Live API (Charon native male voice, strict verbatim reading)
  if (!rawAudioBuf && Date.now() >= geminiTtsQuotaBlockedUntil) {
    for (let attempt = 1; attempt <= 2; attempt++) {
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
        await Promise.race([donePromise, new Promise((r) => setTimeout(r, 26000))]);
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
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[GURU-TTS] gemini-4-live attempt ${attempt} failed: ${msg}`);
        if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
          geminiTtsQuotaBlockedUntil = Date.now() + 8 * 60 * 1000;
          break;
        }
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
  }

  let usedFallback = false;
  if (!rawAudioBuf) {
    console.warn(
      `[GURU-TTS] Switching to zero-quota Urdu baritone fallback (${lastErr instanceof Error ? lastErr.message.slice(0, 80) : 'quota guard'})`
    );
    rawAudioBuf = await synthesizeZeroQuotaUrduFallbackWav(urduText, cacheKey);
    usedFallback = true;
  }

  const tmpDir = path.join('/tmp', `guru_tts_${cacheKey}`);
  await fs.mkdir(tmpDir, { recursive: true });
  try {
    const inWav = path.join(tmpDir, 'in.wav');
    const outWav = path.join(tmpDir, 'out.wav');
    await fs.writeFile(inWav, rawAudioBuf);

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
    if (!usedFallback) {
      await fs.writeFile(cachePath, wavBuf).catch(() => {});
    }
    return { buf: wavBuf, fromCache: false, usedFallback };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function prepareAssets(workDir: string): Promise<PreparedAssets> {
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
    aiThumbHero,
    aiRentedSet,
    aiFakeLaptop,
    aiFunnelTrap,
    aiVictimRoom,
    aiCreatorBurnout,
  ] = await Promise.all([
    findImg('deepfake_studio_bg_'),
    findImg('anime_host_explain_'),
    findImg('anime_host_warning_'),
    findImg('anime_host_think_'),
    findImg('guru_thumb_left_host_'),
    findImg('guru_rented_lambo_set_'),
    findImg('guru_fake_laptop_dashboard_'),
    findImg('guru_funnel_trap_pyramid_'),
    findImg('guru_victim_student_room_'),
    findImg('yt_creator_burnout_'),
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

  const [ancExplain, ancWarning, ancThink] = await Promise.all([
    buildScaledKeyHost(rawExplain, 'anc_explain.png', 940),
    buildScaledKeyHost(rawWarning, 'anc_warning.png', 940),
    buildScaledKeyHost(rawThink, 'anc_think.png', 940),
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
      vid_scroll_1: reqFile(path.join(ytDir, 'vid_scroll_1.mp4')),
      vid_money_1: reqFile(path.join(ytDir, 'vid_money_1.mp4')),
      vid_graph_1: reqFile(path.join(ytDir, 'vid_graph_1.mp4')),
      vid_phone_1: reqFile(path.join(dfDir, 'vid_phone_1.mp4')),
      vid_phone_2: reqFile(path.join(dfDir, 'vid_phone_2.mp4')),
      vid_bank_1: reqFile(path.join(dfDir, 'vid_bank_1.mp4')),
      vid_crowd_1: reqFile(path.join(ytDir, 'vid_crowd_1.mp4')),
      vid_typing_1: reqFile(path.join(ytDir, 'vid_typing_1.mp4')),
      vid_edit_1: reqFile(path.join(ytDir, 'vid_edit_1.mp4')),
      vid_camera_1: reqFile(path.join(ytDir, 'vid_camera_1.mp4')),
      vid_cyber_1: reqFile(path.join(dfDir, 'vid_cyber_1.mp4')),
      vid_studio_1: reqFile(path.join(dfDir, 'vid_mic_1.mp4')),
      vid_server_2: reqFile(path.join(ytDir, 'vid_server_2.mp4')),
      vid_city_hd: reqFile(path.join(dfDir, 'vid_city_hd.mp4')),
      ai_thumb_hero: aiThumbHero,
      ai_rented_set: aiRentedSet,
      ai_fake_laptop: aiFakeLaptop,
      ai_funnel_trap: aiFunnelTrap,
      ai_victim_room: aiVictimRoom,
      ai_creator_burnout: aiCreatorBurnout,
    },
    studioBgPan,
    hostAnchor: {
      explain: ancExplain,
      warning: ancWarning,
      think: ancThink,
    },
    cinematicThumbBg: aiThumbHero,
  };
}

export async function assembleStereoPcmTrack(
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

  if (sceneId === 'ae_guru_cold_open_hud') {
    return `<!doctype html><html><head><style>${sharedCss}
      .center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 22px; }
      .clock { font-size: 40px; font-weight: 900; letter-spacing: 5px; color: #fde047; }
      .cash { font-size: 152px; font-weight: 900; letter-spacing: 2px; color: #22c55e; text-shadow: 0 0 60px rgba(34,197,94,0.55); }
      .headline { font-size: 56px; font-weight: 900; letter-spacing: 2px; color: #ffffff; text-transform: uppercase; background: rgba(220,38,38,0.28); border: 2px solid rgba(239,68,68,0.75); padding: 14px 36px; border-radius: 12px; }
      .stat-bar { display: flex; gap: 36px; margin-top: 14px; }
      .stat { background: rgba(15,23,42,0.86); border: 1.5px solid rgba(255,255,255,0.16); padding: 20px 36px; border-radius: 14px; text-align: center; }
      .stat-num { font-size: 54px; font-weight: 900; color: #fde047; }
      .stat-lbl { font-size: 20px; font-weight: 700; color: #cbd5e1; letter-spacing: 2px; margin-top: 4px; }
    </style></head><body>
      <div class="grid-bg" id="grid"></div>
      <div class="center" id="cam">
        <div class="clock" id="clk">02:00 AM · INSTAGRAM REELS SPONSORED AD</div>
        <div class="cash" id="cash">$50,000 / MO</div>
        <div class="headline" id="hd">GHULAMI CHHODO · LAMBO CHALAO?</div>
        <div class="stat-bar" id="bars">
          <div class="stat"><div class="stat-num" id="s1">1</div><div class="stat-lbl">RENTED SUPERCAR</div></div>
          <div class="stat"><div class="stat-num" id="s2" style="color:#ef4444;">0%</div><div class="stat-lbl">VERIFIED TAX PROOF</div></div>
          <div class="stat"><div class="stat-num" id="s3">95%</div><div class="stat-lbl">BUYERS FAIL RATE</div></div>
        </div>
      </div>
      <div class="vignette"></div>
      <script>
        const easeOut = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(1, dur);
          document.getElementById('grid').style.transform = 'scale(' + (1 + p*0.08) + ')';
          const camScale = 0.94 + easeOut(Math.min(1, p * 2.5)) * 0.10 + (p > 0.65 ? (p - 0.65) * 0.25 : 0);
          document.getElementById('cam').style.transform = 'scale(' + camScale.toFixed(4) + ')';
          const cashEl = document.getElementById('cash');
          if (p < 0.55) {
            const val = Math.round(easeOut(Math.min(1, p * 2.2)) * 50000);
            cashEl.textContent = '$' + val.toLocaleString('en-US') + ' / MO';
            cashEl.style.color = '#22c55e';
            document.getElementById('hd').textContent = 'GHULAMI CHHODO · LAMBO CHALAO?';
          } else {
            cashEl.textContent = 'FAKE ILLUSION!';
            cashEl.style.color = '#ef4444';
            cashEl.style.textShadow = '0 0 65px rgba(239,68,68,0.8)';
            document.getElementById('hd').textContent = 'ASLI BUSINESS: COURSE BECHNA!';
          }
          document.getElementById('s3').textContent = Math.round(easeOut(Math.min(1, p * 1.4)) * 95) + '%';
          document.getElementById('bars').style.opacity = String(easeOut(Math.min(1, p * 3.2)));
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_rented_illusion_breakdown') {
    return `<!doctype html><html><head><style>${sharedCss}
      .wrap { position: absolute; inset: 66px 110px 140px 110px; display: flex; flex-direction: column; justify-content: space-between; }
      .kicker { font-size: 23px; font-weight: 900; letter-spacing: 3px; color: #fde047; }
      .h1 { font-size: 54px; font-weight: 900; margin-top: 6px; }
      .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 28px; margin-top: 24px; flex: 1; }
      .card { background: rgba(15,23,42,0.88); border: 2px solid rgba(255,255,255,0.14); border-top: 10px solid #ef4444; border-radius: 16px; padding: 34px 30px; display: flex; flex-direction: column; justify-content: space-between; }
      .tag { font-size: 20px; font-weight: 800; color: #ef4444; letter-spacing: 2px; }
      .title { font-size: 34px; font-weight: 900; margin: 12px 0; line-height: 1.2; }
      .price { font-size: 64px; font-weight: 900; color: #fde047; }
      .desc { font-size: 22px; color: #cbd5e1; line-height: 1.45; font-weight: 600; }
      .total-bar { margin-top: 24px; background: rgba(220,38,38,0.22); border: 2px solid #ef4444; border-radius: 14px; padding: 20px 34px; display: flex; justify-content: space-between; align-items: center; font-size: 32px; font-weight: 900; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="wrap">
        <div>
          <div class="kicker">DUBAI &amp; MIAMI · FAKE BILLIONAIRE PROP MATH</div>
          <div class="h1">EK DIN MEIN <span style="color:#ef4444;">30 REELS</span> KA KHARCHA</div>
        </div>
        <div class="grid">
          <div class="card" id="c1">
            <div><div class="tag">PROP #1 · SUPERCAR</div><div class="title">Lamborghini / McLaren Rental</div></div>
            <div class="price">$300</div>
            <div class="desc">2 ghante ka rental · 15 Reels ke liye 4 alag kapde change</div>
          </div>
          <div class="card" id="c2">
            <div><div class="tag">PROP #2 · WAREHOUSE</div><div class="title">Fake Private Jet Studio Set</div></div>
            <div class="price">$100</div>
            <div class="desc">Zameen par khada nakli cabin · sirf studio lights ka khel</div>
          </div>
          <div class="card" id="c3">
            <div><div class="tag">PROP #3 · FLEX</div><div class="title">Rental Watch + Inspect Element</div></div>
            <div class="price">$500</div>
            <div class="desc">Rolex rent + browser code edit se $100K dashboard screenshot</div>
          </div>
        </div>
        <div class="total-bar" id="tot">
          <span>TOTAL FAKE LIFESTYLE COST: <span style="color:#fde047;">~$900 TOTAL</span></span>
          <span style="color:#22c55e;">COURSE SALES: $100,000+</span>
        </div>
      </div>
      <div class="vignette"></div>
      <script>
        const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(1, dur);
          ['c1','c2','c3'].forEach((id, i) => {
            const cp = ease(Math.max(0, Math.min(1, (p - i*0.18) * 3.2)));
            const el = document.getElementById(id);
            el.style.opacity = String(cp);
            el.style.transform = 'translateY(' + ((1 - cp)*42).toFixed(1) + 'px)';
          });
          const tp = ease(Math.max(0, Math.min(1, (p - 0.56) * 3.5)));
          document.getElementById('tot').style.opacity = String(tp);
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_upsell_funnel_pyramid') {
    return `<!doctype html><html><head><style>${sharedCss}
      .wrap { position: absolute; inset: 54px 120px 140px 120px; display: flex; flex-direction: column; justify-content: space-between; }
      .h1 { font-size: 52px; font-weight: 900; }
      .ladder { display: flex; flex-direction: column; gap: 18px; align-items: center; margin-top: 18px; flex: 1; justify-content: center; }
      .tier {
        height: 112px; border-radius: 14px; display: flex; justify-content: space-between; align-items: center;
        padding: 0 38px; border: 2px solid rgba(255,255,255,0.2); box-shadow: 0 18px 40px rgba(0,0,0,0.65);
      }
      .t-lbl { font-size: 30px; font-weight: 900; }
      .t-sub { font-size: 19px; color: #e2e8f0; font-weight: 600; margin-top: 3px; }
      .t-price { font-size: 46px; font-weight: 900; color: #fde047; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="wrap">
        <div>
          <div style="font-size:21px;font-weight:900;color:#fde047;letter-spacing:3px;">THE PAIN FUNNEL · UPSELL LADDER</div>
          <div class="h1">"COMMENT GOLD" SE <span style="color:#ef4444;">$10,000 SCAM</span> TAK</div>
        </div>
        <div class="ladder">
          <div class="tier" id="t1" style="width:1420px;background:rgba(30,41,59,0.92);border-left:12px solid #38bdf8;">
            <div><div class="t-lbl">STEP 1 · BAIT (FREE WEBINAR + PDF)</div><div class="t-sub">Comment GOLD → Bot DM → Pre-recorded Live Workshop + Fake Timer</div></div>
            <div class="t-price">$0 – $27</div>
          </div>
          <div class="tier" id="t2" style="width:1240px;background:rgba(30,41,59,0.92);border-left:12px solid #fde047;">
            <div><div class="t-lbl">STEP 2 · VIDEO COURSE</div><div class="t-sub">Basic YouTube par milne wali cheezein fancy package mein</div></div>
            <div class="t-price">$497</div>
          </div>
          <div class="tier" id="t3" style="width:1060px;background:rgba(69,10,10,0.9);border-left:12px solid #f97316;">
            <div><div class="t-lbl">STEP 3 · VIP INNER CIRCLE MENTORSHIP</div><div class="t-sub">"Basic se kaam nahi chalega, asli secret VIP mein hai"</div></div>
            <div class="t-price">$2,997</div>
          </div>
          <div class="tier" id="t4" style="width:880px;background:rgba(127,29,29,0.95);border-left:12px solid #ef4444;">
            <div><div class="t-lbl">STEP 4 · DONE-FOR-YOU AI STORE</div><div class="t-sub">FTC Exposed: Phantom Automated Stores → Total Loss</div></div>
            <div class="t-price">$10,000+</div>
          </div>
        </div>
      </div>
      <div class="vignette"></div>
      <script>
        const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(1, dur);
          ['t1','t2','t3','t4'].forEach((id, i) => {
            const tp = ease(Math.max(0, Math.min(1, (p - i*0.18) * 3.4)));
            const el = document.getElementById(id);
            el.style.opacity = String(tp);
            el.style.transform = 'scale(' + (0.9 + tp*0.1).toFixed(3) + ')';
          });
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_ftc_paper_proof') {
    return `<!doctype html><html><head><style>${sharedCss}
      .stage { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; perspective: 1400px; }
      .doc {
        width: 1240px; background: #faf5e8; color: #111827; padding: 62px 74px 124px;
        border-radius: 8px; box-shadow: 0 40px 100px rgba(0,0,0,0.82);
        border-top: 12px solid #dc2626; position: relative; transform-origin: center center;
      }
      .kicker { font-size: 22px; font-weight: 900; letter-spacing: 3px; color: #dc2626; margin-bottom: 16px; }
      .title { font-size: 46px; font-weight: 900; line-height: 1.18; color: #0f172a; margin-bottom: 26px; }
      .para { font-size: 31px; line-height: 1.62; color: #1e293b; font-weight: 600; position: relative; }
      .hl-txt {
        font-weight: 900; color: #090d16; padding: 3px 8px; border-radius: 4px;
        background-image: linear-gradient(90deg, rgba(255, 235, 59, 0.90) 100%, transparent 100%);
        background-repeat: no-repeat;
        background-size: var(--hlw, 0%) 100%;
        -webkit-box-decoration-break: clone;
        box-decoration-break: clone;
      }
      .stamp {
        position: absolute; right: 48px; bottom: 26px; border: 5px solid #dc2626;
        color: #dc2626; font-size: 28px; font-weight: 900; padding: 10px 24px;
        letter-spacing: 3px; transform: rotate(-7deg); opacity: 0;
      }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="stage">
        <div class="doc" id="doc">
          <div class="kicker">FEDERAL TRADE COMMISSION (FTC) · OFFICIAL ENFORCEMENT</div>
          <div class="title">PHANTOM "DONE-FOR-YOU" AI STORES EXPOSED</div>
          <div class="para">
            FTC enforcement lawsuits ne sabit kiya ke "$10,000–$25,000 Automated E-Commerce Stores" bechne wale schemes <span class="hl-txt" id="hl1">MILLIONS OF DOLLARS LOSS</span> ka sabab bane — buyers ne kabhi wada kiye gaye profits wapas nahi kamaye.
          </div>
          <div class="stamp" id="stmp">FTC CRACKDOWN</div>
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
          const sc = 0.88 + enter * 0.14 + p * 0.08;
          document.getElementById('doc').style.transform =
            'rotateY(' + rotY.toFixed(2) + 'deg) rotateX(' + rotX.toFixed(2) + 'deg) scale(' + sc.toFixed(4) + ')';
          const hlP = ease(Math.max(0, Math.min(1, (p - 0.22) * 2.2)));
          document.getElementById('hl1').style.setProperty('--hlw', (hlP * 100).toFixed(1) + '%');
          const stP = ease(Math.max(0, Math.min(1, (p - 0.56) * 4.0)));
          const st = document.getElementById('stmp');
          st.style.opacity = String(stP);
          st.style.transform = 'rotate(-7deg) scale(' + (1.45 - stP * 0.45).toFixed(3) + ')';
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_95_percent_fail_chart') {
    return `<!doctype html><html><head><style>${sharedCss}
      .wrap { position: absolute; inset: 74px 120px 140px 120px; display: flex; flex-direction: column; justify-content: space-between; }
      .hdr { display: flex; justify-content: space-between; align-items: flex-end; }
      .h1 { font-size: 54px; font-weight: 900; color: #fff; }
      .sub { font-size: 23px; color: #94a3b8; font-weight: 700; letter-spacing: 2px; }
      .big95 { font-size: 92px; font-weight: 900; color: #ef4444; line-height: 1; }
      .chart-box { flex: 1; margin-top: 24px; background: rgba(15,23,42,0.78); border: 1.5px solid rgba(255,255,255,0.14); border-radius: 18px; padding: 30px; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="wrap">
        <div class="hdr">
          <div>
            <div class="sub">INDEPENDENT BUYER AUDIT DATA</div>
            <div class="h1">BUYER REALITY VS <span style="color:#fde047;">GURU COURSE SALES</span></div>
          </div>
          <div style="text-align:right">
            <div class="big95" id="pct">0%</div>
            <div class="sub" style="color:#fde047;">ZERO NET PROFIT / LOSS</div>
          </div>
        </div>
        <div class="chart-box">
          <svg viewBox="0 0 1560 560" width="100%" height="100%">
            <line x1="80" y1="490" x2="1500" y2="490" stroke="#334155" stroke-width="3"/>
            <line x1="80" y1="290" x2="1500" y2="290" stroke="#1e293b" stroke-width="2" stroke-dasharray="10 10"/>
            <line x1="80" y1="100" x2="1500" y2="100" stroke="#1e293b" stroke-width="2" stroke-dasharray="10 10"/>
            <path id="pFail" d="M 100 180 C 320 260, 520 390, 740 435 C 980 465, 1240 475, 1460 480" fill="none" stroke="#ef4444" stroke-width="11" stroke-linecap="round"/>
            <path id="pGuru" d="M 100 450 C 360 410, 620 280, 880 180 C 1120 110, 1290 75, 1460 55" fill="none" stroke="#22c55e" stroke-width="11" stroke-linecap="round"/>
            <text x="1020" y="135" fill="#22c55e" font-size="30" font-weight="900">GURU UPSELL REVENUE</text>
            <text x="980" y="435" fill="#ef4444" font-size="30" font-weight="900">90–95% BUYERS (AD BURN + FEES)</text>
          </svg>
        </div>
      </div>
      <div class="vignette"></div>
      <script>
        const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        const pf = document.getElementById('pFail'), pg = document.getElementById('pGuru');
        const lf = pf.getTotalLength(), lg = pg.getTotalLength();
        pf.style.strokeDasharray = lf; pg.style.strokeDasharray = lg;
        window.__setFrameTime = (t, dur) => {
          const p = ease(Math.min(1, (t / Math.max(1, dur)) * 1.25));
          pf.style.strokeDashoffset = (lf * (1 - p)).toFixed(1);
          pg.style.strokeDashoffset = (lg * (1 - p)).toFixed(1);
          document.getElementById('pct').textContent = Math.round(p * 95) + '%';
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_global_scam_map') {
    return `<!doctype html><html><head><style>${sharedCss}
      .hud { position: absolute; top: 42px; left: 96px; z-index: 4; }
      .k { font-size: 22px; font-weight: 800; color: #fde047; letter-spacing: 3px; }
      .h { font-size: 54px; font-weight: 900; margin-top: 6px; }
      .num { font-size: 46px; font-weight: 900; color: #ef4444; margin-top: 6px; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="hud">
        <div class="k">FBI &amp; FTC GLOBAL INVESTMENT FRAUD LOSSES</div>
        <div class="h">$5.7 BILLION SE <span style="color:#ef4444;">$8.6 BILLION+</span></div>
        <div class="num" id="lossCounter">$0.0B REPORTED</div>
      </div>
      <div id="mapWrap" style="position:absolute;inset:0;transform-origin:1280px 540px;">
        <svg viewBox="0 0 1920 1080" width="1920" height="1080">
          <path d="M220,240 L520,210 L580,390 L460,490 L330,470 L210,360 Z" fill="#1e293b" stroke="#334155" stroke-width="3"/>
          <path d="M840,210 L1080,190 L1100,370 L860,390 Z" fill="#1e293b" stroke="#334155" stroke-width="3"/>
          <path d="M860,410 L1090,420 L1110,770 L940,810 L830,610 Z" fill="#1e293b" stroke="#334155" stroke-width="3"/>
          <path d="M1110,220 L1650,210 L1690,510 L1460,570 L1240,560 L1120,410 Z" fill="#1e293b" stroke="#334155" stroke-width="3"/>
          <path d="M1230,440 L1370,440 L1340,620 L1250,590 Z" fill="#dc2626" opacity="0.52" stroke="#ef4444" stroke-width="3"/>
          <path id="arc1" d="M 380 370 Q 750 180 1120 440" fill="none" stroke="#38bdf8" stroke-width="5" stroke-dasharray="14 10"/>
          <path id="arc2" d="M 1120 440 Q 1210 380 1300 500" fill="none" stroke="#fde047" stroke-width="7"/>
          <circle cx="1120" cy="440" r="14" fill="#fde047"/>
          <text x="1100" y="405" fill="#fde047" font-size="22" font-weight="900" text-anchor="middle">DUBAI PROP SETS</text>
          <circle id="pulse" cx="1300" cy="500" r="24" fill="none" stroke="#ef4444" stroke-width="5"/>
          <circle cx="1300" cy="500" r="14" fill="#ef4444"/>
          <text x="1300" y="566" fill="#fff" font-size="26" font-weight="900" text-anchor="middle">PAKISTAN &amp; INDIA YOUTH</text>
        </svg>
      </div>
      <div class="vignette"></div>
      <script>
        const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        const a1 = document.getElementById('arc1'), a2 = document.getElementById('arc2');
        const l1 = a1.getTotalLength(), l2 = a2.getTotalLength();
        a1.style.strokeDasharray = l1; a2.style.strokeDasharray = l2;
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(1, dur);
          const zp = ease(Math.max(0, Math.min(1, p * 1.15)));
          document.getElementById('mapWrap').style.transform = 'scale(' + (1 + zp * 0.52).toFixed(4) + ')';
          a1.style.strokeDashoffset = (l1 * (1 - zp)).toFixed(1);
          a2.style.strokeDashoffset = (l2 * (1 - zp)).toFixed(1);
          document.getElementById('lossCounter').textContent = '$' + (zp * 8.6).toFixed(1) + 'B+ ANNUAL LOSS';
          const pr = 20 + ((t * 48) % 62);
          const pls = document.getElementById('pulse');
          pls.setAttribute('r', pr.toFixed(1));
          pls.setAttribute('opacity', (1 - ((t * 48) % 62) / 62).toFixed(2));
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_psychology_dopamine_trap') {
    return `<!doctype html><html><head><style>${sharedCss}
      .wrap { position: absolute; inset: 54px 110px 140px 110px; display: flex; flex-direction: column; justify-content: space-between; }
      .h1 { font-size: 52px; font-weight: 900; }
      .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 28px; margin-top: 22px; flex: 1; }
      .box { background: rgba(15,23,42,0.9); border: 2px solid rgba(255,255,255,0.14); border-left: 12px solid #ef4444; border-radius: 16px; padding: 30px 34px; display: flex; flex-direction: column; justify-content: center; gap: 10px; }
      .bt { font-size: 32px; font-weight: 900; color: #fde047; }
      .bd { font-size: 24px; color: #e2e8f0; font-weight: 600; line-height: 1.45; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="wrap">
        <div>
          <div style="font-size:21px;font-weight:900;color:#fde047;letter-spacing:3px;">PSYCHOLOGICAL MANIPULATION SYSTEM</div>
          <div class="h1">4 HATHIYAR JO DIMAG <span style="color:#ef4444;">HACK KARTE HAIN</span></div>
        </div>
        <div class="grid">
          <div class="box" id="b1"><div class="bt">1. FOMO (WAQT NIKALNE KA DAR)</div><div class="bd">Agar aaj join nahi kiya toh yeh golden mauqa hath se gaya</div></div>
          <div class="box" id="b2"><div class="bt">2. FAKE SCARCITY TIMER</div><div class="bd">"Sirf 2 seats baqi!" — jabke timer har refresh par reset hota hai</div></div>
          <div class="box" id="b3"><div class="bt">3. SHAME FRAMING</div><div class="bd">"Tum 9-to-5 mein sado ge jabke duniya aage nikal rahi hai"</div></div>
          <div class="box" id="b4"><div class="bt">4. SURVIVORSHIP BIAS</div><div class="bd">95% fail students gayab — sirf 1 lucky screenshot baar baar chalao</div></div>
        </div>
      </div>
      <div class="vignette"></div>
      <script>
        const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(1, dur);
          ['b1','b2','b3','b4'].forEach((id, i) => {
            const bp = ease(Math.max(0, Math.min(1, (p - i*0.18) * 3.5)));
            const el = document.getElementById(id);
            el.style.opacity = String(bp);
            el.style.transform = 'translateY(' + ((1 - bp)*28).toFixed(1) + 'px)';
          });
        };
      </script>
    </body></html>`;
  }

  // ae_5_red_flags_playbook
  return `<!doctype html><html><head><style>${sharedCss}
    .wrap { position: absolute; inset: 48px 110px 140px 110px; display: flex; flex-direction: column; justify-content: space-between; }
    .h1 { font-size: 50px; font-weight: 900; }
    .list { display: flex; flex-direction: column; gap: 14px; margin-top: 14px; flex: 1; justify-content: center; }
    .row { background: rgba(15,23,42,0.9); border: 2px solid #22c55e; border-left: 14px solid #22c55e; border-radius: 12px; padding: 18px 28px; display: flex; justify-content: space-between; align-items: center; }
    .rt { font-size: 27px; font-weight: 900; color: #fde047; }
    .rd { font-size: 22px; color: #f1f5f9; font-weight: 600; }
  </style></head><body>
    <div class="grid-bg"></div>
    <div class="wrap">
      <div>
        <div style="font-size:21px;font-weight:900;color:#22c55e;letter-spacing:3px;">PAISE DENE SE PEHLE ANTI-SCAM SHIELD</div>
        <div class="h1">5 PAKKAY <span style="color:#ef4444;">RED FLAGS</span> CHECKLIST</div>
      </div>
      <div class="list">
        <div class="row" id="r1"><div class="rt">RED FLAG #1</div><div class="rd">Kya sirf Lambo / Dashboard screenshot hai — ya verified Tax &amp; Company Registry?</div></div>
        <div class="row" id="r2"><div class="rt">RED FLAG #2</div><div class="rd">Guru ki asli kamai Skill se ho rahi hai ya sirf Course / VIP fees bechne se?</div></div>
        <div class="row" id="r3"><div class="rt">RED FLAG #3</div><div class="rd">Fake "Aaj raat 12 baje offer khatam" pressure &amp; countdown timer</div></div>
        <div class="row" id="r4"><div class="rt">RED FLAG #4</div><div class="rd">No clear written Refund Policy — sirf EasyPaisa / Crypto wallet transfer</div></div>
        <div class="row" id="r5"><div class="rt">RED FLAG #5</div><div class="rd">Google par "[Name] + Scam / FTC / Consumer Complaint" zaroor search karein!</div></div>
      </div>
    </div>
    <div class="vignette"></div>
    <script>
      const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
      window.__setFrameTime = (t, dur) => {
        const p = t / Math.max(1, dur);
        ['r1','r2','r3','r4','r5'].forEach((id, i) => {
          const rp = ease(Math.max(0, Math.min(1, (p - i*0.14) * 3.8)));
          const el = document.getElementById(id);
          el.style.opacity = String(rp);
          el.style.transform = 'translateX(' + ((1 - rp)*45).toFixed(1) + 'px)';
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
  const aeCacheDir = path.resolve(process.cwd(), '.work', '.guru_ae_cache');
  await fs.mkdir(aeCacheDir, { recursive: true });
  const cacheKey = crypto
    .createHash('sha1')
    .update(`guru_ae_v1|${sceneId}|${exactFrames}|${assContent}`)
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
  const cutsCacheDir = path.resolve(process.cwd(), '.work', '.guru_cuts_cache');
  await fs.mkdir(cutsCacheDir, { recursive: true });
  const cacheKey = crypto
    .createHash('sha1')
    .update(`guru_montage_v1|${JSON.stringify(shots)}|${exactFrames}|${assContent}`)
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
        `[${idx}:v]fps=${FPS},${panExpr},setsar=1,eq=contrast=1.08:saturation=0.92:brightness=-0.02,vignette=PI/4.5,trim=0:${sec.toFixed(3)},setpts=PTS-STARTPTS[s${idx}]`
      );
    } else {
      const ss = shot.startSec ?? 0;
      inputs.push('-stream_loop', '-1', '-ss', ss.toFixed(2), '-i', src);
      const cropFx =
        shot.zoomMode === 'crash'
          ? `scale=2060:1158:force_original_aspect_ratio=increase,crop=1920:1080:x='min(130,n*6)':y='min(70,n*3)'`
          : `scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080`;
      chains.push(
        `[${idx}:v]fps=${FPS},${cropFx},setsar=1,eq=contrast=1.08:saturation=0.90:brightness=-0.03,vignette=PI/4.5,trim=0:${sec.toFixed(3)},setpts=PTS-STARTPTS[s${idx}]`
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
        background: rgba(7, 10, 18, 0.86);
        border: 1.5px solid rgba(255,255,255,0.16);
        border-left: 12px solid #ef4444;
        padding: 28px 34px; display: flex; flex-direction: column; justify-content: center; gap: 10px;
        box-shadow: 0 22px 50px rgba(0,0,0,0.68);
      }
      .top { font-size: 22px; font-weight: 900; letter-spacing: 3px; color: #fde047; }
      .main { font-size: 46px; font-weight: 900; line-height: 1.05; color: #ffffff; letter-spacing: -0.5px; }
      .acc { font-size: 23px; font-weight: 800; letter-spacing: 2px; color: #94a3b8; }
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
  const cutsCacheDir = path.resolve(process.cwd(), '.work', '.guru_cuts_cache');
  await fs.mkdir(cutsCacheDir, { recursive: true });
  const cacheKey = crypto
    .createHash('sha1')
    .update(`guru_host_v1|${beat.id}|${beat.hostPose || 'explain'}|${JSON.stringify(beat.kineticBadge || null)}|${exactFrames}|${assContent}`)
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
          top: 44px;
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
          margin-bottom: 16px;
        }
        .w1 {
          font-size: 102px;
          font-weight: 900;
          color: #ffffff;
          line-height: 0.94;
          letter-spacing: -2px;
          text-shadow: 0 10px 28px rgba(0,0,0,0.95), 0 3px 0 #0f172a;
        }
        .w2 {
          font-size: 152px;
          font-weight: 900;
          line-height: 0.92;
          letter-spacing: -3px;
          background: linear-gradient(180deg, #fef08a 10%, #facc15 55%, #f97316 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          filter: drop-shadow(0 8px 0 #7f1d1d) drop-shadow(0 18px 38px rgba(239,68,68,0.68));
          margin-top: 4px;
        }
        .sub {
          margin-top: 10px;
          font-size: 31px;
          font-weight: 800;
          letter-spacing: 2.2px;
          color: #e2e8f0;
          text-shadow: 0 4px 16px rgba(0,0,0,0.95);
        }
        .brand {
          position: absolute;
          right: 68px;
          bottom: 42px;
          font-size: 23px;
          font-weight: 900;
          letter-spacing: 3.5px;
          color: #f8fafc;
          background: rgba(6, 10, 18, 0.84);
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
          <div class="eyebrow">95% FAIL · FTC EXPOSED</div>
          <div class="w1">COURSE BECHO</div>
          <div class="w2">SCAM?!</div>
          <div class="sub">JHOOTE MILLIONAIRES KA SACH</div>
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

export async function produceFakeGuruLandscape(params: {
  job: ProductionJob;
  outputDir: string;
  workDir: string;
  updateJob: (progress: number, stage: string, message?: string) => void;
}): Promise<{ videoUrl: string; thumbnailUrl: string; downloadName: string; probe: ProductionJob['probe'] }> {
  const { job, outputDir, updateJob } = params;
  const workDir = `/tmp/mrmeer_fakeguru_${job.id}`;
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
        routeEndpoint: '/api/render-fake-guru-landscape',
        status,
        progress,
        stage,
        completedSteps: [...completedSteps],
        nextStep,
        beatCount: DOCUMENTARY_BEATS.length,
        completedBeats: [],
        workDir,
        seoPack: FAKE_GURU_SEO_PACK,
        ...extra,
        updatedAt: new Date().toISOString(),
      });
    };

    updateJob(6, 'Assets', 'Preparing 5 bespoke Fake Guru cinema scenes, verified HD B-roll clips & Masked Host...');
    const assets = await prepareAssets(workDir);
    completedSteps.push('assets_verified');

    updateJob(12, 'Natural Male Voice', `Synthesizing ${DOCUMENTARY_BEATS.length} beats in natural adult Pakistani male voice (Gemini Charon + Zero-Quota Guard)...`);
    const urduMap = await batchPrepareUrduTexts(DOCUMENTARY_BEATS.map((b) => b.text));
    const rawWavs = new Array<string>(DOCUMENTARY_BEATS.length);
    const rawDurs = new Array<number>(DOCUMENTARY_BEATS.length);

    for (let i = 0; i < DOCUMENTARY_BEATS.length; i++) {
      const cleanBeat = DOCUMENTARY_BEATS[i].text.replace(/\s+/g, ' ').trim();
      const { buf: wavBuf, fromCache } = await synthesizeUniformBaritoneWav(cleanBeat, urduMap[cleanBeat]);
      const rawPath = path.join(workDir, `vo_raw_${String(i).padStart(2, '0')}.wav`);
      await fs.writeFile(rawPath, wavBuf);
      rawWavs[i] = rawPath;
      rawDurs[i] = (await probeMedia(rawPath)).durationSec;
      const pct = 12 + Math.round(((i + 1) / DOCUMENTARY_BEATS.length) * 18);
      if ((i + 1) % 3 === 0 || i === DOCUMENTARY_BEATS.length - 1) {
        updateJob(pct, 'Natural Male Voice', `Natural male voice beats ${i + 1}/${DOCUMENTARY_BEATS.length} ready`);
      }
      if (!fromCache && i < DOCUMENTARY_BEATS.length - 1) {
        await new Promise((r) => setTimeout(r, 250));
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

    updateJob(40, 'High-CTR Thumbnail', 'Rendering photorealistic cinematic Left-Host Fake Guru Exposé Thumbnail...');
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
    if (probe.videoCodec !== 'h264' || probe.audioCodec !== 'aac' || probe.durationSec < 450) {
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
      `Rendered ${probe.durationSec.toFixed(1)}s (${(probe.durationSec / 60).toFixed(2)}m) 1920x1080 Fake Online Wealth Gurus Exposé (100% Consistent Baritone + AE Motion Graphics + Multi-Clip HD Montage + High-CTR Thumbnail).`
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
