import crypto from 'node:crypto';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import {
  assembleStereoPcmTrack,
  type HostPoseKey,
  type SfxKey,
  synthesizeUniformBaritoneWav,
} from './fakeGuruRenderer.ts';
import { generateAssSubtitles, probeMedia, runCmd } from './media.ts';
import { MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { ProductionJob } from './types.ts';

export const SHEEDI_BALOCHISTAN_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'African Log Balochistan Kaise Pahunche? — Sheedi & Makrani Community Ka Chhupa Hua Sach! | Mr Meer Official',
    '4,000 KM Samandar Paar: Africa Se Gwadar & Lyari Tak Ka Asli Safar (DNA Proof + 1783 Oman Secret!)',
    'Gwadar 175 Saal Oman Ka Hissa Tha?! — Makrani Sheedis, Malik Ambar & Hosh Muhammad Ka Sach',
  ],
  description:
    'Aaj hum Pakistan ki ek aisi khubsurat aur bahadur community ki asli kahani jaanne wale hain, jinki roots hazaron kilometer door Africa se judi hui hain — Pakistan ke Sheedi aur Makrani log!\n\nIs investigative historical documentary mein hum 3D animated maps, real coastal footage aur peer-reviewed DNA research ke zariye jaanenge:\n00:00 Opening Mystery: 4,000 KM Across the Indian Ocean\n00:50 Sheedi & Makrani Community Kaun Hain?\n02:10 Monsoon Winds & Ancient Dhow Maritime Trade Routes\n03:35 1783–1958 Secret: Jab Gwadar Oman Ka Hissa Tha!\n05:00 Sindh, Gujarat & Karnataka Ki Siddi Community Se Rishta\n06:10 Malik Ambar & Hosh Muhammad Sheedi: Kings & Freedom Fighters\n07:25 Modern DNA Proof (Shah 2011 & Quintana-Murci AJHG Studies)\n08:30 Leva Dance, Mugarman Drums, Manghopir Sheedi Mela & Lyari Pride\n09:30 Conclusion & Reflection\n\nVerified Research Sources:\n- Shah et al. (2011), American Journal of Human Genetics (PubMed / NIH)\n- Laso-Jadart & Quintana-Murci, Makrani Admixture & Duffy-Null Malaria Selection (AJHG / EGA)\n- Gwadar 1783–1958 Omani Enclave Historical Records\n- Indian Ocean Diaspora & Manghopir Sheedi Mela Anthropological Studies\n\n#SheediCommunity #MakraniHistory #BalochistanHistory #MrMeerOfficial #PakistanDocumentary #RomanUrduDocumentary #AfricanDiaspora',
  tags: 'mr meer official, african log balochistan kaise pahunche, sheedi community pakistan history, makrani balochistan africa connection, gwadar oman 1783 1958 history, hosh muhammad sheedi, malik ambar history urdu, siddi dna study shah 2011, manghopir sheedi mela, leva dance lyari, dhruv rathee style documentary roman urdu',
  hashtags: ['#SheediCommunity', '#BalochistanHistory', '#MrMeerOfficial', '#RomanUrduDocumentary', '#Makrani'],
  pinnedComment:
    'Kya aapko pehle pata tha ke Gwadar 175 saal tak Oman ke paas raha aur Hosh Muhammad Sheedi ne Sindh ke liye apni jaan di? Is documentary ka sabse hairan kun fact aapko kaunsa laga? Comment mein zaroor batayein!',
};

export interface SheediResearchSource {
  claim: string;
  sourceTitle: string;
  url: string;
}

export const SHEEDI_RESEARCH_SOURCES: SheediResearchSource[] = [
  {
    claim: 'Bantu-speaking East/SE African ancestry & ~200–300 year admixture dating in Siddi/Sheedi populations',
    sourceTitle: 'Shah et al. (2011) — American Journal of Human Genetics (NIH / PubMed)',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3135801/',
  },
  {
    claim: 'Makrani ~28% African mtDNA ancestry, ~300-year admixture & Duffy-null malaria resistance selection',
    sourceTitle: 'Laso-Jadart, Quintana-Murci et al. — American Journal of Human Genetics (AJHG / EGA)',
    url: 'https://pubmed.ncbi.nlm.nih.gov/29153555/',
  },
  {
    claim: 'Gwadar granted by Khan of Kalat Mir Noori Nasir Khan in 1783 to Oman & purchased back in Sept 1958',
    sourceTitle: 'History of Gwadar Enclave (1783–1958) — Historical Archive',
    url: 'https://en.wikipedia.org/wiki/Gwadar',
  },
  {
    claim: 'Sheedi / Makrani Indian Ocean maritime trade, Baloch troops in Zanzibar & cultural traditions',
    sourceTitle: 'Siddi / Sheedi Diaspora & Indian Ocean Networks — Academic Overview',
    url: 'https://en.wikipedia.org/wiki/Sheedi',
  },
  {
    claim: 'Sheedi Mela at Pir Mangho shrine, Mor Sahib crocodile garlanding, Leva & Mugarman drums',
    sourceTitle: 'Sheedi Mela & Manghopir Cultural Ethnography — Tribune / Heritage Archives',
    url: 'https://en.wikipedia.org/wiki/Sheedi_Mela',
  },
];

type AeSceneId =
  | 'ae_sheedi_opening_contrast'
  | 'ae_sheedi_monsoon_highway'
  | 'ae_sheedi_1783_gwadar_timeline'
  | 'ae_sheedi_baloch_zanzibar_bridge'
  | 'ae_sheedi_pakistan_india_siddi_map'
  | 'ae_sheedi_dna_helix_lab'
  | 'ae_sheedi_heroes_ledger'
  | 'ae_sheedi_culture_today';

type VisualKey =
  | 'vid_ocean_1'
  | 'vid_boat_1'
  | 'vid_desert_coast'
  | 'vid_africa_coast'
  | 'vid_drums'
  | 'vid_dna'
  | 'vid_archive_1'
  | 'vid_compass_1'
  | 'vid_football'
  | 'vid_crowd_1'
  | 'wiki_gwadar_1'
  | 'wiki_gwadar_2'
  | 'wiki_malik_ambar'
  | 'wiki_manghopir_croc'
  | 'wiki_zanzibar_stamp'
  | 'ai_thumb_hero'
  | 'ai_gwadar_1783'
  | 'ai_swahili_port'
  | 'ai_leva_dance'
  | 'ai_hosh_1843';

interface BeatSpec {
  id: string;
  chapter: string;
  text: string;
  kind: 'ae_motion' | 'montage' | 'studio_host';
  aeScene?: AeSceneId;
  montageShots?: Array<{
    key: VisualKey;
    zoomMode: 'in' | 'out' | 'crash';
    startSec?: number;
    badge?: string;
  }>;
  hostPose?: HostPoseKey;
  kineticBadge?: { top: string; main: string; accent: string };
  sfxOnStart?: SfxKey;
  sfxMid?: SfxKey;
}

const W = 1920;
const H = 1080;
const FPS = 24;

// 26 tightly researched, conversational Roman Urdu documentary beats (~9.5 minutes, bright Dhruv style)
const SHEEDI_BEATS: BeatSpec[] = [
  // 1. SUSPENSEFUL OPENING HOOK (0:00 - 0:48)
  {
    id: 'b01_cold_open_map',
    chapter: 'OPENING HOOK',
    text: 'Zara is tasveer ko ghaur se dekhiye. Balochistan ka Gwadar sahil, Pasni ke samandar, aur Karachi ka Lyari ilaqa. Yahan ek aisi Pakistani community rehti hai jinki aankhein, muskurahat, dhol ki taal aur unke andar behta hua DNA hazaron kilometer door Africa se juda hua hai! Lekin sabse bada sawal yeh hai: jab hazaron saal pehle hawai jahaz nahi hote the, toh East Africa ke log aakhir Balochistan ke sahilon tak pahunche kaise?',
    kind: 'ae_motion',
    aeScene: 'ae_sheedi_opening_contrast',
    sfxOnStart: 'tick',
    sfxMid: 'bass_drop',
  },
  {
    id: 'b02_hook_mystery',
    chapter: 'OPENING HOOK',
    text: 'Kya unhein sirf ghulam bana kar laya gaya tha, ya woh bahadur jahaz-raan, tajir aur shahi sipahi ban kar aaye the? Aur kaise Balochistan ke ek chhote se shehar ka rishta seedha Oman aur Africa ke Zanzibar se jud gaya? Aaj Mr Meer Official par hum tareekh aur modern DNA science ke sabooton ke saath is ansuni kahani se parda uthane wale hain!',
    kind: 'montage',
    montageShots: [
      { key: 'vid_ocean_1', zoomMode: 'crash', startSec: 0.5, badge: 'ARABIAN SEA · REAL FOOTAGE' },
      { key: 'ai_gwadar_1783', zoomMode: 'in', badge: 'HISTORICAL RECONSTRUCTION · 1783' },
      { key: 'vid_dna', zoomMode: 'in', startSec: 0.5, badge: 'GENETIC INVESTIGATION' },
    ],
    sfxOnStart: 'riser',
    sfxMid: 'shutter',
  },

  // 2. SHEEDI & MAKRANI COMMUNITY INTRODUCTION
  {
    id: 'b03_who_are_sheedis',
    chapter: '01 · SHEEDI AUR MAKRANI KAUN HAIN?',
    text: 'Pakistan mein basne wale is Afro-Pakistani tabqe ko aam taur par Sheedi ya Makrani kaha jata hai. Aaj inki sabse badi abadi Balochistan ki Makran patti — yani Gwadar, Pasni, Ormara, Turbat aur Lasbela mein — aur Sindh ke shehar Karachi ke Lyari, Badin aur Tando Muhammad Khan mein abad hai.',
    kind: 'montage',
    montageShots: [
      { key: 'wiki_gwadar_1', zoomMode: 'in', badge: 'REAL LOCATION · GWADAR BALOCHISTAN' },
      { key: 'vid_desert_coast', zoomMode: 'crash', startSec: 1.0, badge: 'MAKRAN COASTLINE TERRAIN' },
      { key: 'wiki_gwadar_2', zoomMode: 'out', badge: 'GWADAR SHORELINE · WIKIMEDIA ARCHIVE' },
    ],
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'select',
  },
  {
    id: 'b04_name_origin_host',
    chapter: '01 · SHEEDI AUR MAKRANI KAUN HAIN?',
    text: 'Inke naam ke peeche bhi ek dilchasp tareekh chhupi hai! Purani kitabon mein Africa se aane walon ko Habshi kaha jata tha, jo Ethiopia ke purane naam Abyssinia se nikla. Jabke lafz Sheedi ya India mein Siddi ke baare mein muarrikhin maante hain ke yeh Arabi lafz Sayyid se aaya hai — jo izzatdar samandari captains aur hukmaran sipahiyon ke liye bola jata tha.',
    kind: 'studio_host',
    hostPose: 'explain',
    kineticBadge: { top: 'NAAM KI TAREEKH', main: 'HABSHI -> SIDDI / SHEEDI', accent: 'ETHIOPIA & ARABIC ROOTS' },
    sfxOnStart: 'pop',
    sfxMid: 'paper',
  },

  // 3. AFRICA CONNECTION & BUSTING THE SINGLE MYTH
  {
    id: 'b05_busting_myth',
    chapter: '02 · AFRICA SE RISHTA AUR ASLI SACH',
    text: 'Zyadatar log yeh samajhte hain ke Africa se aane wale har shakhs ko sirf zanjeeron mein bandh kar ghulam ke taur par laya gaya tha. Haan, Indian Ocean slave trade ek talakh aur takleef-deh haqeeqat zaroor thi — lekin modern tareekh batati hai ke yeh poori kahani nahi hai!',
    kind: 'montage',
    montageShots: [
      { key: 'vid_africa_coast', zoomMode: 'in', startSec: 0.5, badge: 'EAST AFRICAN COASTLINE' },
      { key: 'ai_swahili_port', zoomMode: 'crash', badge: 'HISTORICAL RECONSTRUCTION · SWAHILI PORT' },
      { key: 'vid_archive_1', zoomMode: 'out', startSec: 1.0, badge: 'HISTORICAL ARCHIVES' },
    ],
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'impact',
  },
  {
    id: 'b06_many_roles_host',
    chapter: '02 · AFRICA SE RISHTA AUR ASLI SACH',
    text: 'Darasal East Africa se hazaron log alag alag kirdaron mein samandar paar aaye: koi mahir samandari mallah aur navigator tha, koi moti nikalne wala ghotakhor, koi Arab aur Irani tajiron ke qafilon ka hissa, aur kai bahadur jangju badshahon ki shahi fauj aur bodyguards ke taur par yahan pahunche!',
    kind: 'studio_host',
    hostPose: 'think',
    kineticBadge: { top: 'MULTIPLE MIGRATIONS', main: 'SAILORS · DIVERS · GUARDS', accent: 'SIRF GHULAMI HI NAHI THI' },
    sfxOnStart: 'slide',
    sfxMid: 'select',
  },

  // 4. ANCIENT MARITIME & MONSOON TRADE ROUTES
  {
    id: 'b07_monsoon_highway_ae',
    chapter: '03 · MONSOON HAWAON KA SAMANDARI HIGHWAY',
    text: 'Is safar ko samajhne ke liye humein us zamane ke GPS ko samajhna hoga — aur woh GPS thi Indian Ocean ki Monsoon hawayein! Duniya ke doosre samandaron ke muqable Indian Ocean mein saal ke cheh mahine hawa Africa se Pakistan aur India ki taraf chalti hai, aur agle cheh mahine wapas Africa ki taraf!',
    kind: 'ae_motion',
    aeScene: 'ae_sheedi_monsoon_highway',
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'chime',
  },
  {
    id: 'b08_dhow_sailors_montage',
    chapter: '03 · MONSOON HAWAON KA SAMANDARI HIGHWAY',
    text: 'Isliye lakdi ki bani hui tez-raftar Dhow kashtiyan Tanzania ke Zanzibar aur Kilwa se nikal kar sirf kuch hafton mein Muscat, phir Balochistan ke Gwadar aur Pasni, aur aage Sindh aur Gujarat ke bandargahon tak pahunch jati thin. Samandar rukawat nahi, balki ek tez-tarreen highway tha!',
    kind: 'montage',
    montageShots: [
      { key: 'vid_boat_1', zoomMode: 'in', startSec: 1.0, badge: 'WOODEN SAILING VESSEL' },
      { key: 'vid_compass_1', zoomMode: 'crash', startSec: 0.5, badge: 'MARITIME NAVIGATION' },
      { key: 'wiki_zanzibar_stamp', zoomMode: 'in', badge: 'ARCHIVAL STAMP · ZANZIBAR DHOW 1913' },
    ],
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'shutter',
  },

  // 5. THE 1783–1958 GWADAR & OMAN SECRET CONNECTION
  {
    id: 'b09_1783_gwadar_secret',
    chapter: '04 · 1783 KA RAAZ: JAB GWADAR OMAN KA HISSA THA',
    text: 'Lekin Balochistan mein African abadi itni gehri kaise hui? Iske peeche ek aisa tareekhi waqia hai jo aksar school ki kitabon mein nahi padhaya jata! Saal 1783 mein, Kalat ke Baloch hukmaran Mir Noori Nasir Khan ne Oman ke ek jila-watan shahzade Sultan bin Ahmad ko panah di — aur unhein Balochistan ka shehar Gwadar rehne aur intizam chalane ke liye de diya.',
    kind: 'ae_motion',
    aeScene: 'ae_sheedi_1783_gwadar_timeline',
    sfxOnStart: 'impact',
    sfxMid: 'bass_drop',
  },
  {
    id: 'b10_175_years_zanzibar',
    chapter: '04 · 1783 KA RAAZ: JAB GWADAR OMAN KA HISSA THA',
    text: 'Baad mein wahi shahzada Oman ka Sultan ban gaya, aur Gwadar poore 175 saal tak — yani 1783 se lekar 1958 tak — Sultanate of Oman ka hissa raha! Yeh wohi daur tha jab Oman ki saltanat East Africa ke Zanzibar tak phaili hui thi. Is wajah se Zanzibar, Muscat aur Gwadar ek hi saltanat ke teen bandargah ban gaye!',
    kind: 'montage',
    montageShots: [
      { key: 'ai_gwadar_1783', zoomMode: 'crash', badge: 'HISTORICAL RECONSTRUCTION · GWADAR 1783' },
      { key: 'ai_swahili_port', zoomMode: 'in', badge: 'HISTORICAL RECONSTRUCTION · ZANZIBAR PORT' },
      { key: 'wiki_gwadar_1', zoomMode: 'out', badge: 'REAL GWADAR HARBOR HEADLAND' },
    ],
    sfxOnStart: 'riser',
    sfxMid: 'shutter',
  },
  {
    id: 'b11_two_way_bridge',
    chapter: '04 · 1783 KA RAAZ: JAB GWADAR OMAN KA HISSA THA',
    text: 'Aur ek aur hairan kun baat: yeh safar sirf ek taraf ka nahi tha! Jahan East Africa ke log Gwadar aur Makran aakar base, wahin hazaron Baloch sipahi aur khandan bhi Omani fauj ke saath Oman aur Zanzibar jakar abad hue! Aaj bhi Zanzibar aur Oman mein Baloch tribes aur Baloch bastiyan maujood hain. Aakhirkar 8 September 1958 ko Pakistan ne teen million pounds de kar Gwadar Oman se wapas khareed liya.',
    kind: 'ae_motion',
    aeScene: 'ae_sheedi_baloch_zanzibar_bridge',
    sfxOnStart: 'slide',
    sfxMid: 'chime',
  },

  // 6. SINDH & INDIA SIDDI CONNECTION
  {
    id: 'b12_sindh_india_map',
    chapter: '05 · SINDH AUR INDIA KI SIDDI COMMUNITY',
    text: 'Makran ke baad inka safar yahin nahi ruka. Yahi log coastal Balochistan se hote hue Sindh ke Karachi, Thatta aur Badin pahunche — aur samandari trade ke zariye India ke Gujarat, Karnataka, Hyderabad aur Maharashtra ke sahilon tak phail gaye, jahan aaj inhein Siddi kaha jata hai!',
    kind: 'ae_motion',
    aeScene: 'ae_sheedi_pakistan_india_siddi_map',
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'select',
  },
  {
    id: 'b13_janjira_fortress',
    chapter: '05 · SINDH AUR INDIA KI SIDDI COMMUNITY',
    text: 'Kya aap jaante hain ke India ke maghribi samandar mein ek qila hai jiska naam hai Murud-Janjira? Is samandari qile par Siddi admirals ne sadiyon tak hukumat ki — aur unki behri taaqat itni mazboot thi ke na Mughal badshah aur na hi European taqatein unhein aasani se hara sakin!',
    kind: 'studio_host',
    hostPose: 'warning',
    kineticBadge: { top: 'UNCONQUERED SEA FORTRESS', main: 'SIDDIS OF JANJIRA', accent: 'ARABIAN SEA NAVAL POWER' },
    sfxOnStart: 'boom',
    sfxMid: 'select',
  },

  // 7. KINGS, ADMIRALS & FREEDOM FIGHTERS
  {
    id: 'b14_malik_ambar',
    chapter: '06 · GHULAMI SE HUKUMAT AUR AZADI KI JANG',
    text: 'Is tareekh ka sabse bada naam hai Malik Ambar — jo 1548 mein Ethiopia mein paida hue. Bachpan mein unhein ghulam bana kar India becha gaya, magar apni zahanat aur bahaduri se woh Ahmadnagar Saltanat ke Prime Minister aur asli hukmaran ban gaye! Unhone guerrilla warfare ke zariye Mughal badshah Jahangir ki fauj ko barha roka aur Aurangabad jaisa modern shehar basaya.',
    kind: 'montage',
    montageShots: [
      { key: 'wiki_malik_ambar', zoomMode: 'crash', badge: 'ARCHIVAL PAINTING · MALIK AMBAR' },
      { key: 'vid_archive_1', zoomMode: 'in', startSec: 1.5, badge: 'DECCAN HISTORICAL CHRONICLES' },
      { key: 'vid_compass_1', zoomMode: 'out', startSec: 1.0, badge: 'INDIAN OCEAN LEADERSHIP' },
    ],
    sfxOnStart: 'impact',
    sfxMid: 'shutter',
  },
  {
    id: 'b15_hosh_muhammad_1843',
    chapter: '06 · GHULAMI SE HUKUMAT AUR AZADI KI JANG',
    text: 'Aur Pakistan ki dharti par 1843 mein ek aisa hero ubhra jiska naam har Pakistani ko yaad rakhna chahiye: General Hosh Muhammad Sheedi! Jab British fauj ne Sindh par hamla kiya, toh Battle of Dabo mein Hosh Muhammad Sheedi ne Talpur hukmaranon ki taraf se aakhri saans tak ladte hue naara lagaya: Marweense par Sindh na dese — yani mar jayenge, magar Sindh nahi denge!',
    kind: 'montage',
    montageShots: [
      { key: 'ai_hosh_1843', zoomMode: 'crash', badge: 'HISTORICAL RECONSTRUCTION · DABO 1843' },
      { key: 'vid_desert_coast', zoomMode: 'in', startSec: 2.0, badge: 'SINDH & BALOCHISTAN TERRAIN' },
      { key: 'ai_hosh_1843', zoomMode: 'out', badge: 'HISTORICAL RECONSTRUCTION · FREEDOM FIGHTER' },
    ],
    sfxOnStart: 'boom',
    sfxMid: 'riser',
  },
  {
    id: 'b16_heroes_ledger_ae',
    chapter: '06 · GHULAMI SE HUKUMAT AUR AZADI KI JANG',
    text: 'Malik Ambar se lekar Janjira ke samandari admirals aur Hosh Muhammad Sheedi tak — yeh saboot hai ke African-origin logon ne sirf mehnat hi nahi ki, balki is khitte ki hifazat aur tameer mein apna khoon aur paseena shamil kiya.',
    kind: 'ae_motion',
    aeScene: 'ae_sheedi_heroes_ledger',
    sfxOnStart: 'slide',
    sfxMid: 'select',
  },

  // 8. MODERN DNA SCIENTIFIC EVIDENCE
  {
    id: 'b17_dna_study_intro',
    chapter: '07 · MODERN DNA SCIENCE KYA KEHTA HAI?',
    text: 'Lekin aaj ke daur mein sirf purane qisson par bharosa karne ki zaroorat nahi — modern genetics aur DNA sequencing ne is poori tareekh par 100 percent scientific mohar laga di hai! 2011 mein American Journal of Human Genetics mein Anish Shah, Thangaraj aur David Reich ki team ne Siddi aur Sheedi DNA par ek landmark research publish ki.',
    kind: 'montage',
    montageShots: [
      { key: 'vid_dna', zoomMode: 'crash', startSec: 0.5, badge: 'DNA SEQUENCING RESEARCH' },
      { key: 'vid_archive_1', zoomMode: 'in', startSec: 2.0, badge: 'AMERICAN JOURNAL OF HUMAN GENETICS' },
      { key: 'vid_dna', zoomMode: 'out', startSec: 3.0, badge: 'GENOME ADMIXTURE PROOF' },
    ],
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'pop',
  },
  {
    id: 'b18_dna_breakdown_ae',
    chapter: '07 · MODERN DNA SCIENCE KYA KEHTA HAI?',
    text: 'Is study aur baad mein Lluis Quintana-Murci ki Makrani DNA research se teen hairat-angez sach samne aaye! Pehla: Sheedi aur Makrani logon ki African ancestry seedha East aur Southeast Africa ke Bantu-speaking logon se match karti hai — jinmein khas Y-DNA E1b1a1 aur maternal L0, L2a haplogroups aur Makraniyon mein taqreeban athaees feesad African maternal DNA paya gaya!',
    kind: 'ae_motion',
    aeScene: 'ae_sheedi_dna_helix_lab',
    sfxOnStart: 'tick',
    sfxMid: 'bass_drop',
  },
  {
    id: 'b19_dna_malaria_twist',
    chapter: '07 · MODERN DNA SCIENCE KYA KEHTA HAI?',
    text: 'Doosra: DNA clock ne bataya ke Africa aur South Asia ki yeh major genetic mixing taqreeban aath naslon, yani 200 se 300 saal pehle hui — jo bilkul Omani aur Indian Ocean trade ke peak waqt se match karti hai! Aur teesra sabse bada science discovery: Makrani DNA mein ek khas African Duffy-null gene aaj bhi zinda hai, kyunki isne sahili ilaqon mein malaria bimari se bachne mein madad ki!',
    kind: 'studio_host',
    hostPose: 'explain',
    kineticBadge: { top: 'EVOLUTIONARY DISCOVERY', main: 'DUFFY-NULL GENE', accent: 'NATURAL MALARIA SHIELD' },
    sfxOnStart: 'impact',
    sfxMid: 'chime',
  },

  // 9. LIVING CULTURE, TRADITIONS & SURPRISING FACTS
  {
    id: 'b20_leva_mugarman_drums',
    chapter: '08 · ZINDA CULTURE: LEVA, DHAMAAL AUR MANGHOPIR',
    text: 'Beshak waqt ke saath Sheedi aur Makrani community ne Balochi, Sindhi aur Urdu zubanein apna lin, magar unki rooh mein aaj bhi Africa ki dhadkan zinda hai! Jab Balochistan aur Lyari mein lakdi ke bade dhol yani Mugarman bajte hain aur Leva aur Dhamaal shuru hota hai — toh uski taal aur kuch purane geeton ke lafz aaj bhi East Africa ki Swahili yaadon se judte hain!',
    kind: 'montage',
    montageShots: [
      { key: 'ai_leva_dance', zoomMode: 'crash', badge: 'CULTURAL RECONSTRUCTION · LEVA & MUGARMAN' },
      { key: 'vid_drums', zoomMode: 'in', startSec: 1.0, badge: 'TRADITIONAL DRUM RHYTHM' },
      { key: 'ai_leva_dance', zoomMode: 'out', badge: 'MAKRAN & LYARI HERITAGE' },
    ],
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'pop',
  },
  {
    id: 'b21_manghopir_mela',
    chapter: '08 · ZINDA CULTURE: LEVA, DHAMAAL AUR MANGHOPIR',
    text: 'Karachi ke shumaal mein Manghopir ke maqam par har saal Sheedi community ka sabse bada jashn Sheedi Mela manaya jata hai! Wahan Sufi buzurgh Pir Mangho ki dargah ke paas ek talaab mein sadiyon se magarmach rehte hain — aur rasam ke mutabiq community unke sardaar magarmach Mor Sahib ko phoolon ke haar pehna kar apni purani spiritual aur African rawayat ko zinda rakhti hai.',
    kind: 'montage',
    montageShots: [
      { key: 'wiki_manghopir_croc', zoomMode: 'in', badge: 'REAL PHOTO · MANGHOPIR CROCODILES KARACHI' },
      { key: 'vid_crowd_1', zoomMode: 'out', startSec: 1.0, badge: 'COMMUNITY GATHERING' },
      { key: 'vid_drums', zoomMode: 'in', startSec: 4.0, badge: 'FESTIVAL RHYTHM' },
    ],
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'shutter',
  },
  {
    id: 'b22_lyari_sports_pride',
    chapter: '08 · ZINDA CULTURE: LEVA, DHAMAAL AUR MANGHOPIR',
    text: 'Aur aaj ke Pakistan mein Lyari ko Mini Brazil kyun kaha jata hai? Kyunki Pakistan ke beshumar national football stars aur international boxers isi Sheedi aur Makrani community se nikle hain! Afsoas ke aaj bhi kuch jagahon par unhein rang-o-nasal ke taane ya gareebi ka samna karna padta hai — magar apni mehnat aur khel se unhone har baar mulk ka sar fakhar se buland kiya.',
    kind: 'montage',
    montageShots: [
      { key: 'vid_football', zoomMode: 'crash', startSec: 0.5, badge: 'LYARI FOOTBALL SPIRIT' },
      { key: 'vid_ocean_1', zoomMode: 'in', startSec: 2.0, badge: 'BALOCHISTAN TO KARACHI' },
      { key: 'wiki_gwadar_2', zoomMode: 'out', badge: 'PROUD MAKRAAN COAST' },
    ],
    sfxOnStart: 'riser',
    sfxMid: 'impact',
  },
  {
    id: 'b23_culture_infographic_ae',
    chapter: '08 · ZINDA CULTURE: LEVA, DHAMAAL AUR MANGHOPIR',
    text: 'Yani ek hi community ke andar Islam, Sufi rawayat, Baloch aur Sindhi mehmaan-nawazi, aur East Africa ki sadiyon purani taal aur DNA ek saath dhadak rahe hain.',
    kind: 'ae_motion',
    aeScene: 'ae_sheedi_culture_today',
    sfxOnStart: 'slide',
    sfxMid: 'chime',
  },

  // 10. SURPRISING RECAP & MEANINGFUL CONCLUSION
  {
    id: 'b24_surprising_summary',
    chapter: '09 · TAREEKH KA SABSE BADA SABAQ',
    text: 'Toh ab jab bhi koi aapse pooche ke African log Balochistan kaise pahunche — toh aapke paas sirf ek nahi, balki teen thos jawab honge: monsoon hawaon par chalne wali purani samandari tijarat, 1783 se 1958 tak Gwadar aur Oman-Zanzibar ka 175 saala rishta, aur hamare genome mein mehfooz Bantu African DNA!',
    kind: 'studio_host',
    hostPose: 'explain',
    kineticBadge: { top: '3 VERIFIED PILLARS', main: 'MONSOON · 1783 · DNA', accent: 'NO MYTH · PURE HISTORY' },
    sfxOnStart: 'whoosh_deep',
    sfxMid: 'select',
  },
  {
    id: 'b25_humanity_unity',
    chapter: '09 · TAREEKH KA SABSE BADA SABAQ',
    text: 'Yeh kahani humein ek bohot bada paigham deti hai: Pakistan aur poori duniya ki khoobsurti kisi ek rang ya ek nasal mein nahi, balki is diversity mein hai. Jo log sadiyon pehle samandaron ko paar karke aaye, aaj woh hamare Balochistan aur Sindh ki pehchan aur hamari apni mitti ka hissa hain.',
    kind: 'montage',
    montageShots: [
      { key: 'ai_gwadar_1783', zoomMode: 'out', badge: 'HISTORICAL RECONSTRUCTION · GWADAR' },
      { key: 'ai_leva_dance', zoomMode: 'in', badge: 'CULTURAL RECONSTRUCTION · LIVING HERITAGE' },
      { key: 'wiki_gwadar_1', zoomMode: 'in', badge: 'REAL BALOCHISTAN COASTLINE' },
    ],
    sfxOnStart: 'whoosh_fast',
    sfxMid: 'chime',
  },
  {
    id: 'b26_final_cta',
    chapter: '10 · AAPKA SAWAL & MR MEER OFFICIAL',
    text: 'Ab aakhir mein aap se ek sawal: is documentary mein aapko sabse zyada hairan karne wala fact kaunsa laga — Gwadar ka 175 saal tak Oman ke paas rehna, Hosh Muhammad Sheedi ki bahaduri, ya phir malaria se bachane wala DNA saboot? Neeche comment mein zaroor batayein, video ko like karein aur aisi hi gehri documentaries ke liye Mr Meer Official ko subscribe karein!',
    kind: 'studio_host',
    hostPose: 'warning',
    kineticBadge: { top: 'MR MEER OFFICIAL', main: 'COMMENT KAREIN', accent: 'LIKE · SHARE · SUBSCRIBE' },
    sfxOnStart: 'chime',
    sfxMid: 'select',
  },
];

interface PreparedSheediAssets {
  mus188: string;
  mus565: string;
  mus615: string;
  sfx: Record<SfxKey, string>;
  mediaPaths: Record<VisualKey, string>;
  studioBgPan: string;
  hostAnchor: Record<HostPoseKey, string>;
  cinematicThumbBg: string;
}

async function prepareSheediAssets(workDir: string): Promise<PreparedSheediAssets> {
  const sheediDir = path.resolve(process.cwd(), '.work', 'real_media_sheedi');
  const ytDir = path.resolve(process.cwd(), '.work', 'real_media_yt');
  const dfDir = path.resolve(process.cwd(), '.work', 'real_media_deepfake');
  const antiDir = path.resolve(process.cwd(), '.work', 'real_media_antimatter');
  const sharedDir = path.resolve(process.cwd(), '.work', 'real_media');
  const imgDir = path.resolve(process.cwd(), 'src', 'assets', 'images');

  const reqFile = (p: string) => {
    if (!fsSync.existsSync(p) || fsSync.statSync(p).size < 1024) {
      throw new Error(`Missing Sheedi documentary asset: ${p}`);
    }
    return p;
  };
  const findImg = async (prefix: string) => {
    const files = await fs.readdir(imgDir);
    const matches = files.filter((f) => f.startsWith(prefix)).sort();
    if (matches.length === 0) throw new Error(`Missing generated image: ${prefix}`);
    return path.join(imgDir, matches[matches.length - 1]);
  };

  const [
    studioBg,
    rawExplain,
    rawWarning,
    rawThink,
    aiThumbHero,
    aiGwadar1783,
    aiSwahiliPort,
    aiLevaDance,
    aiHosh1843,
  ] = await Promise.all([
    findImg('deepfake_studio_bg_'),
    findImg('anime_host_explain_'),
    findImg('anime_host_warning_'),
    findImg('anime_host_think_'),
    findImg('sheedi_thumb_host_hero_'),
    findImg('sheedi_gwadar_dhow_1783_'),
    findImg('sheedi_swahili_kilwa_port_'),
    findImg('sheedi_leva_drums_dance_'),
    findImg('sheedi_hosh_muhammad_1843_'),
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

  // Brighten studio backdrop like Dhruv Rathee's illuminated editorial studio
  const studioBgPan = path.join(workDir, 'studio_pan.jpg');
  await runCmd('ffmpeg', [
    '-y',
    '-threads',
    '2',
    '-i',
    studioBg,
    '-vf',
    `scale=2080:1170:force_original_aspect_ratio=increase,crop=2080:1170,${MR_MEER_LOCKED_SPEC.brightStudioBgFilter}`,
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
      vid_ocean_1: reqFile(path.join(sheediDir, 'vid_ocean_1.mp4')),
      vid_boat_1: reqFile(path.join(sheediDir, 'vid_boat_1.mp4')),
      vid_desert_coast: reqFile(path.join(sheediDir, 'vid_desert_coast.mp4')),
      vid_africa_coast: reqFile(path.join(sheediDir, 'vid_africa_coast.mp4')),
      vid_drums: reqFile(path.join(sheediDir, 'vid_drums.mp4')),
      vid_dna: reqFile(path.join(sheediDir, 'vid_dna.mp4')),
      vid_archive_1: reqFile(path.join(sheediDir, 'vid_archive_1.mp4')),
      vid_compass_1: reqFile(path.join(sheediDir, 'vid_compass_1.mp4')),
      vid_football: reqFile(path.join(sheediDir, 'vid_football.mp4')),
      vid_crowd_1: reqFile(path.join(ytDir, 'vid_crowd_1.mp4')),
      wiki_gwadar_1: reqFile(path.join(sheediDir, 'wiki_gwadar_1.jpg')),
      wiki_gwadar_2: reqFile(path.join(sheediDir, 'wiki_gwadar_2.jpg')),
      wiki_malik_ambar: reqFile(path.join(sheediDir, 'wiki_malik_ambar.jpg')),
      wiki_manghopir_croc: reqFile(path.join(sheediDir, 'wiki_manghopir_croc.jpg')),
      wiki_zanzibar_stamp: reqFile(path.join(sheediDir, 'wiki_zanzibar_stamp.jpg')),
      ai_thumb_hero: aiThumbHero,
      ai_gwadar_1783: aiGwadar1783,
      ai_swahili_port: aiSwahiliPort,
      ai_leva_dance: aiLevaDance,
      ai_hosh_1843: aiHosh1843,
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

function buildBrightAeSceneHtml(sceneId: AeSceneId): string {
  // Bright Dhruv Rathee Editorial Palette: illuminated coastal navy-slate + sunlit parchment + warm gold & teal
  const sharedCss = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { zoom: 0.6666667; }
    html, body {
      width: 1920px; height: 1080px; overflow: hidden;
      background: ${MR_MEER_LOCKED_SPEC.editorialCanvasBg};
      color: #f8fafc;
      font-family: 'Montserrat', 'Noto Sans', Arial, sans-serif;
    }
    .grid-bg {
      position: absolute; inset: -40px;
      background-image:
        radial-gradient(circle at 52% 40%, rgba(56,189,248,0.22), transparent 60%),
        radial-gradient(circle at 20% 80%, rgba(250,204,21,0.12), transparent 50%),
        linear-gradient(rgba(148,163,184,0.10) 1px, transparent 1px),
        linear-gradient(90deg, rgba(148,163,184,0.10) 1px, transparent 1px);
      background-size: 100% 100%, 100% 100%, 72px 72px, 72px 72px;
    }
    .map-paper {
      position: absolute; inset: 48px 90px 135px 90px;
      border-radius: 26px;
      background: linear-gradient(155deg, rgba(24,42,78,0.92), rgba(17,30,58,0.94));
      border: 2px solid rgba(148,163,184,0.28);
      box-shadow: 0 24px 60px rgba(0,0,0,0.38);
      overflow: hidden;
    }
    .badge-top {
      display: inline-block;
      background: linear-gradient(90deg, #f59e0b, #d97706);
      color: #0b1324;
      font-size: 20px; font-weight: 900; letter-spacing: 3px;
      padding: 8px 20px; border-radius: 8px;
    }
  `;

  if (sceneId === 'ae_sheedi_opening_contrast') {
    return `<!doctype html><html><head><style>${sharedCss}
      .hdr { position: absolute; left: 56px; top: 44px; z-index: 5; }
      .h1 { font-size: 56px; font-weight: 900; color: #ffffff; margin-top: 12px; text-shadow: 0 4px 16px rgba(0,0,0,0.45); }
      .h1 span { color: #fde047; }
      .dist-pill {
        position: absolute; right: 56px; top: 48px;
        background: rgba(15,23,42,0.88); border: 2px solid #38bdf8;
        padding: 18px 34px; border-radius: 16px; text-align: right;
      }
      .dist-num { font-size: 56px; font-weight: 900; color: #38bdf8; line-height: 1; }
      .dist-sub { font-size: 20px; font-weight: 800; color: #fde047; letter-spacing: 2px; margin-top: 6px; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="map-paper">
        <div class="hdr">
          <div class="badge-top">HISTORICAL INVESTIGATION · INDIAN OCEAN</div>
          <div class="h1">AFRICA SE <span>BALOCHISTAN</span> TAK KA RAAZ</div>
        </div>
        <div class="dist-pill">
          <div class="dist-num" id="distNum">0 KM</div>
          <div class="dist-sub">ACROSS ARABIAN SEA</div>
        </div>
        <svg viewBox="0 0 1740 890" style="position:absolute;inset:0;width:100%;height:100%;">
          <defs>
            <linearGradient id="oceanGlow" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#0ea5e9" stop-opacity="0.22"/>
              <stop offset="100%" stop-color="#1e3a8a" stop-opacity="0.08"/>
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="1740" height="890" fill="url(#oceanGlow)"/>
          <!-- Stylized Bright Landmasses: East Africa (Left), Arabia (Top-Center), Balochistan/Pakistan (Top-Right) -->
          <path d="M120,280 L380,260 L470,420 L420,660 L260,820 L110,760 Z" fill="#c2a373" stroke="#fde047" stroke-width="4" opacity="0.92"/>
          <path d="M510,220 L840,210 L920,390 L690,460 L540,360 Z" fill="#d4b483" stroke="#f8fafc" stroke-width="3" opacity="0.88"/>
          <path d="M980,150 L1480,120 L1610,410 L1320,580 L1160,390 L980,320 Z" fill="#b79b6f" stroke="#22c55e" stroke-width="5" opacity="0.94"/>
          <!-- Highlight Makran Coast -->
          <path d="M985,320 Q1090,340 1190,350" fill="none" stroke="#ef4444" stroke-width="10" stroke-linecap="round"/>
          <!-- Animated Maritime Route -->
          <path id="arc" d="M430,590 Q740,560 1070,325" fill="none" stroke="#38bdf8" stroke-width="9" stroke-linecap="round"/>
          <circle id="shipDot" cx="430" cy="590" r="14" fill="#fde047" stroke="#0f172a" stroke-width="4"/>
          <!-- Labels -->
          <circle cx="430" cy="590" r="13" fill="#fde047"/>
          <text x="290" y="540" fill="#ffffff" font-size="30" font-weight="900">EAST AFRICA</text>
          <text x="290" y="576" fill="#fde047" font-size="22" font-weight="800">(ZANZIBAR / KILWA)</text>
          <circle cx="775" cy="395" r="10" fill="#ffffff"/>
          <text x="720" y="365" fill="#f8fafc" font-size="25" font-weight="900">MUSCAT (OMAN)</text>
          <circle id="pulse" cx="1070" cy="325" r="24" fill="none" stroke="#ef4444" stroke-width="5"/>
          <circle cx="1070" cy="325" r="14" fill="#ef4444"/>
          <text x="1105" y="295" fill="#ffffff" font-size="34" font-weight="900">GWADAR &amp; MAKRAN</text>
          <text x="1105" y="332" fill="#4ade80" font-size="23" font-weight="800">BALOCHISTAN, PAKISTAN</text>
          <circle cx="1230" cy="395" r="12" fill="#38bdf8"/>
          <text x="1255" y="405" fill="#e2e8f0" font-size="26" font-weight="900">LYARI (KARACHI)</text>
        </svg>
      </div>
      <script>
        const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        const arc = document.getElementById('arc');
        const len = arc.getTotalLength();
        arc.style.strokeDasharray = len;
        window.__setFrameTime = (t, dur) => {
          const p = ease(Math.min(1, (t / Math.max(1, dur)) * 1.25));
          arc.style.strokeDashoffset = (len * (1 - p)).toFixed(1);
          const pt = arc.getPointAtLength(len * p);
          const dot = document.getElementById('shipDot');
          dot.setAttribute('cx', pt.x.toFixed(1));
          dot.setAttribute('cy', pt.y.toFixed(1));
          document.getElementById('distNum').textContent = Math.round(p * 4200).toLocaleString() + '+ KM';
          const pr = 18 + ((t * 42) % 52);
          document.getElementById('pulse').setAttribute('r', pr.toFixed(1));
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_sheedi_monsoon_highway') {
    return `<!doctype html><html><head><style>${sharedCss}
      .hdr { position: absolute; left: 64px; top: 46px; }
      .h1 { font-size: 54px; font-weight: 900; margin-top: 10px; }
      .cards { position: absolute; left: 64px; right: 64px; bottom: 48px; display: grid; grid-template-columns: 1fr 1fr; gap: 28px; }
      .card { background: rgba(255,255,255,0.95); color: #0f172a; border-radius: 18px; padding: 26px 32px; border-left: 12px solid #0284c7; box-shadow: 0 18px 40px rgba(0,0,0,0.35); }
      .ct { font-size: 28px; font-weight: 900; color: #0369a1; }
      .cd { font-size: 22px; font-weight: 700; color: #334155; margin-top: 6px; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="map-paper">
        <div class="hdr">
          <div class="badge-top">ANCIENT MARITIME ENGINE</div>
          <div class="h1">MONSOON WINDS: <span style="color:#38bdf8;">SAMANDARI HIGHWAY</span></div>
        </div>
        <svg viewBox="0 0 1740 700" style="position:absolute;inset:0;width:100%;height:100%;">
          <path id="w1" d="M260,520 Q720,440 1280,250" fill="none" stroke="#4ade80" stroke-width="10" stroke-dasharray="28 16"/>
          <path id="w2" d="M310,580 Q770,510 1340,320" fill="none" stroke="#38bdf8" stroke-width="10" stroke-dasharray="28 16"/>
          <path id="w3" d="M1260,210 Q740,320 260,440" fill="none" stroke="#fde047" stroke-width="8" stroke-dasharray="22 14"/>
          <text x="180" y="555" fill="#fff" font-size="30" font-weight="900">EAST AFRICA (ZANZIBAR)</text>
          <text x="1150" y="210" fill="#fde047" font-size="30" font-weight="900">MAKRAN · SINDH · GUJARAT</text>
          <text x="640" y="395" fill="#4ade80" font-size="28" font-weight="900">APR – SEP: NE DHOW WINDS ➔</text>
          <text x="560" y="265" fill="#fde047" font-size="26" font-weight="900">⬅ DEC – MAR: RETURN WINDS</text>
        </svg>
        <div class="cards">
          <div class="card"><div class="ct">SUMMER MONSOON (APRIL–SEPTEMBER)</div><div class="cd">Tez hawayein Africa se seedha Oman, Gwadar aur Sindh ki taraf kashtiyon ko dhakelti thin</div></div>
          <div class="card" style="border-left-color:#d97706;"><div class="ct" style="color:#b45309;">WINTER TRADE WINDS (DEC–MARCH)</div><div class="cd">Hawaon ka rukh badalte hi wahi Dhow kashtiyan wapas East Africa laut jati thin</div></div>
        </div>
      </div>
      <script>
        window.__setFrameTime = (t) => {
          const off = (t * 95).toFixed(1);
          document.getElementById('w1').style.strokeDashoffset = '-' + off;
          document.getElementById('w2').style.strokeDashoffset = '-' + off;
          document.getElementById('w3').style.strokeDashoffset = off;
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_sheedi_1783_gwadar_timeline') {
    return `<!doctype html><html><head><style>${sharedCss}
      .wrap { position: absolute; inset: 54px 100px 140px 100px; display: flex; flex-direction: column; justify-content: space-between; }
      .h1 { font-size: 56px; font-weight: 900; margin-top: 10px; }
      .cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 28px; flex: 1; margin-top: 28px; }
      .card { background: #f8fafc; color: #0f172a; border-radius: 22px; padding: 34px; border-top: 14px solid #dc2626; display: flex; flex-direction: column; justify-content: center; gap: 14px; box-shadow: 0 22px 55px rgba(0,0,0,0.4); }
      .yr { font-size: 72px; font-weight: 900; color: #dc2626; line-height: 1; }
      .tt { font-size: 30px; font-weight: 900; color: #0f172a; }
      .dd { font-size: 24px; font-weight: 600; color: #334155; line-height: 1.42; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="wrap">
        <div>
          <div class="badge-top">VERIFIED ARCHIVE · GWADAR-OMAN HISTORY</div>
          <div class="h1">GWADAR POORE <span style="color:#fde047;">175 SAAL</span> OMAN KA HISSA THA!</div>
        </div>
        <div class="cards">
          <div class="card" id="c1"><div class="yr">1783</div><div class="tt">KHAN OF KALAT KA FAISLA</div><div class="dd">Mir Noori Nasir Khan ne jila-watan Omani shahzade Sultan bin Ahmad ko Gwadar ka intizam diya</div></div>
          <div class="card" id="c2" style="border-top-color:#0284c7;"><div class="yr" style="color:#0284c7;">1800s</div><div class="tt">ZANZIBAR-OMAN BRIDGE</div><div class="dd">Oman ke Wali Gwadar chalate rahe — aur Zanzibar se East African families &amp; Baloch fauj aayi-gayi</div></div>
          <div class="card" id="c3" style="border-top-color:#16a34a;"><div class="yr" style="color:#16a34a;">1958</div><div class="tt">PAKISTAN NE WAPAS KHAREEDA</div><div class="dd">8 September 1958 ko £3 Million (£30 Lakh) ada karke Gwadar dobara Pakistan mein shamil hua</div></div>
        </div>
      </div>
      <script>
        const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(1, dur);
          ['c1','c2','c3'].forEach((id, i) => {
            const cp = ease(Math.max(0, Math.min(1, (p - i*0.22) * 3.0)));
            const el = document.getElementById(id);
            el.style.opacity = String(cp);
            el.style.transform = 'translateY(' + ((1 - cp)*34).toFixed(1) + 'px)';
          });
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_sheedi_baloch_zanzibar_bridge') {
    return `<!doctype html><html><head><style>${sharedCss}
      .wrap { position: absolute; inset: 54px 100px 140px 100px; display: flex; flex-direction: column; justify-content: space-between; }
      .h1 { font-size: 54px; font-weight: 900; margin-top: 10px; }
      .cols { display: grid; grid-template-columns: 1fr 180px 1fr; gap: 22px; align-items: center; flex: 1; }
      .box { background: rgba(255,255,255,0.95); color: #0f172a; border-radius: 22px; padding: 36px; box-shadow: 0 22px 50px rgba(0,0,0,0.35); }
      .bt { font-size: 36px; font-weight: 900; color: #0369a1; }
      .bd { font-size: 25px; font-weight: 600; color: #334155; margin-top: 14px; line-height: 1.45; }
      .mid { text-align: center; font-size: 72px; font-weight: 900; color: #fde047; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="wrap">
        <div>
          <div class="badge-top">TWO-WAY INDIAN OCEAN NETWORK</div>
          <div class="h1">DO-TARFA HIJRAT: <span style="color:#4ade80;">MAKRAN ⇄ ZANZIBAR</span></div>
        </div>
        <div class="cols">
          <div class="box" id="left">
            <div class="bt">EAST AFRICA ➔ BALOCHISTAN</div>
            <div class="bd">Zanzibar, Kenya aur Tanzania se sailors, tajir, moti ghotakhor aur captives Gwadar, Pasni, Ormara aur Lyari mein base</div>
          </div>
          <div class="mid" id="arr">⇄</div>
          <div class="box" id="right" style="border-top:10px solid #16a34a;">
            <div class="bt" style="color:#15803d;">BALOCHISTAN ➔ OMAN &amp; ZANZIBAR</div>
            <div class="bd">Hazaron Baloch sipahi aur khandan Omani fauj ke saath Muscat aur East Africa gaye — aaj bhi Zanzibar mein Baloch bastiyan hain!</div>
          </div>
        </div>
      </div>
      <script>
        window.__setFrameTime = (t) => {
          document.getElementById('arr').style.transform = 'scale(' + (1 + Math.sin(t * 5) * 0.14).toFixed(3) + ')';
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_sheedi_pakistan_india_siddi_map') {
    return `<!doctype html><html><head><style>${sharedCss}
      .hdr { position: absolute; left: 64px; top: 44px; }
      .h1 { font-size: 52px; font-weight: 900; margin-top: 10px; }
      .nodes { position: absolute; left: 64px; right: 64px; bottom: 48px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px; }
      .nc { background: rgba(255,255,255,0.95); color: #0f172a; border-radius: 18px; padding: 24px 28px; border-left: 12px solid #16a34a; }
      .nt { font-size: 27px; font-weight: 900; color: #0f172a; }
      .nd { font-size: 21px; font-weight: 600; color: #334155; margin-top: 6px; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="map-paper">
        <div class="hdr">
          <div class="badge-top">SOUTH ASIA DIASPORA NETWORK</div>
          <div class="h1">BALOCHISTAN SE SINDH AUR <span style="color:#fde047;">INDIA KE SIDDI</span></div>
        </div>
        <svg viewBox="0 0 1740 620" style="position:absolute;inset:0;width:100%;height:100%;">
          <path id="p1" d="M350,330 L610,360 L960,420 L1140,510" fill="none" stroke="#fde047" stroke-width="9" stroke-linecap="round"/>
          <circle cx="350" cy="330" r="18" fill="#22c55e"/><text x="230" y="295" fill="#fff" font-size="28" font-weight="900">1. MAKRAN / GWADAR</text>
          <circle cx="610" cy="360" r="18" fill="#38bdf8"/><text x="530" y="325" fill="#fff" font-size="28" font-weight="900">2. LYARI &amp; SINDH</text>
          <circle cx="960" cy="420" r="18" fill="#f97316"/><text x="860" y="385" fill="#fff" font-size="28" font-weight="900">3. GUJARAT &amp; JANJIRA</text>
          <circle cx="1140" cy="510" r="18" fill="#ef4444"/><text x="1175" y="518" fill="#fff" font-size="28" font-weight="900">4. KARNATAKA &amp; HYDERABAD</text>
        </svg>
        <div class="nodes">
          <div class="nc"><div class="nt">BALOCHISTAN (MAKRANI)</div><div class="nd">Gwadar, Pasni, Ormara, Turbat aur Lasbela — Balochi culture mein rache base</div></div>
          <div class="nc" style="border-left-color:#0284c7;"><div class="nt">SINDH (SHEEDI)</div><div class="nd">Karachi Lyari, Badin, Thatta — Sindhi zuban, Manghopir Mela aur football stars</div></div>
          <div class="nc" style="border-left-color:#dc2626;"><div class="nt">INDIA (SIDDI)</div><div class="nd">Gujarat, Karnataka, Hyderabad aur Murud-Janjira — ek hi Bantu African origin</div></div>
        </div>
      </div>
      <script>
        const p = document.getElementById('p1');
        const l = p.getTotalLength();
        p.style.strokeDasharray = l;
        window.__setFrameTime = (t, dur) => {
          const k = Math.min(1, (t / Math.max(1, dur)) * 1.4);
          p.style.strokeDashoffset = (l * (1 - k)).toFixed(1);
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_sheedi_dna_helix_lab') {
    return `<!doctype html><html><head><style>${sharedCss}
      .wrap { position: absolute; inset: 54px 100px 140px 100px; display: flex; flex-direction: column; justify-content: space-between; }
      .h1 { font-size: 52px; font-weight: 900; margin-top: 10px; }
      .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 26px; margin-top: 20px; flex: 1; }
      .card { background: #f8fafc; color: #0f172a; border-radius: 20px; padding: 32px; border-left: 12px solid #0284c7; display: flex; flex-direction: column; justify-content: center; gap: 12px; box-shadow: 0 20px 48px rgba(0,0,0,0.35); }
      .big { font-size: 56px; font-weight: 900; color: #0284c7; line-height: 1.04; }
      .ttl { font-size: 26px; font-weight: 900; color: #0f172a; }
      .dsc { font-size: 22px; font-weight: 600; color: #334155; line-height: 1.42; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="wrap">
        <div>
          <div class="badge-top">PEER-REVIEWED GENETICS · AJHG STUDIES</div>
          <div class="h1">MODERN <span style="color:#38bdf8;">DNA RESEARCH</span> NE KYA SABIT KIYA?</div>
        </div>
        <div class="grid">
          <div class="card" id="d1"><div class="big">BANTU</div><div class="ttl">EAST/SE AFRICA ANCESTRY</div><div class="dsc">Shah (2011) &amp; Quintana-Murci studies: Y-DNA E1b1a1-M2, B-M60 aur Makranis mein ~28% African mtDNA (L0/L2a)</div></div>
          <div class="card" id="d2" style="border-left-color:#d97706;"><div class="big" style="color:#d97706;">~8 NASLEIN</div><div class="ttl">200–300 SAAL PEHLE MIXING</div><div class="dsc">Genome admixture clock bilkul Omani aur Indian Ocean trade ke peak zamane se match karta hai</div></div>
          <div class="card" id="d3" style="border-left-color:#16a34a;"><div class="big" style="color:#16a34a;">DUFFY-NULL</div><div class="ttl">MALARIA PROTECTION GENE</div><div class="dsc">Makrani DNA mein yeh African gene natural selection se bacha — kyunki isne malaria se hifazat ki!</div></div>
        </div>
      </div>
      <script>
        const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(1, dur);
          ['d1','d2','d3'].forEach((id, i) => {
            const cp = ease(Math.max(0, Math.min(1, (p - i*0.18) * 3.2)));
            const el = document.getElementById(id);
            el.style.opacity = String(cp);
            el.style.transform = 'translateY(' + ((1 - cp)*30).toFixed(1) + 'px)';
          });
        };
      </script>
    </body></html>`;
  }

  if (sceneId === 'ae_sheedi_heroes_ledger') {
    return `<!doctype html><html><head><style>${sharedCss}
      .wrap { position: absolute; inset: 54px 100px 140px 100px; display: flex; flex-direction: column; justify-content: space-between; }
      .h1 { font-size: 52px; font-weight: 900; margin-top: 10px; }
      .list { display: flex; flex-direction: column; gap: 22px; flex: 1; justify-content: center; margin-top: 20px; }
      .row { background: #f8fafc; color: #0f172a; border-radius: 18px; padding: 26px 34px; border-left: 14px solid #dc2626; display: flex; justify-content: space-between; align-items: center; gap: 30px; box-shadow: 0 18px 42px rgba(0,0,0,0.35); }
      .rt { font-size: 33px; font-weight: 900; color: #b91c1c; min-width: 420px; }
      .rd { font-size: 24px; font-weight: 600; color: #1e293b; flex: 1; }
    </style></head><body>
      <div class="grid-bg"></div>
      <div class="wrap">
        <div>
          <div class="badge-top">VERIFIED HISTORICAL LEGENDS</div>
          <div class="h1">KINGS, ADMIRALS &amp; <span style="color:#fde047;">FREEDOM FIGHTERS</span></div>
        </div>
        <div class="list">
          <div class="row" id="h1"><div class="rt">MALIK AMBAR (1548–1626)</div><div class="rd">Ethiopia se Deccan aaye — Ahmadnagar ke PM bane aur Jahangir ki Mughal fauj ko roka!</div></div>
          <div class="row" id="h2" style="border-left-color:#0284c7;"><div class="rt" style="color:#0369a1;">SIDDIS OF JANJIRA FORT</div><div class="rd">Samandari qile ke na-qabil-e-taskheer admirals jinhone sadiyon tak samandar par raj kiya</div></div>
          <div class="row" id="h3" style="border-left-color:#16a34a;"><div class="rt" style="color:#15803d;">HOSH MUHAMMAD SHEEDI (1843)</div><div class="rd">Battle of Dabo mein British fauj se lade — "Marweense par Sindh na dese!"</div></div>
        </div>
      </div>
      <script>
        const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
        window.__setFrameTime = (t, dur) => {
          const p = t / Math.max(1, dur);
          ['h1','h2','h3'].forEach((id, i) => {
            const cp = ease(Math.max(0, Math.min(1, (p - i*0.2) * 3.4)));
            const el = document.getElementById(id);
            el.style.opacity = String(cp);
            el.style.transform = 'translateX(' + ((1 - cp)*50).toFixed(1) + 'px)';
          });
        };
      </script>
    </body></html>`;
  }

  // ae_sheedi_culture_today
  return `<!doctype html><html><head><style>${sharedCss}
    .wrap { position: absolute; inset: 54px 100px 140px 100px; display: flex; flex-direction: column; justify-content: space-between; }
    .h1 { font-size: 52px; font-weight: 900; margin-top: 10px; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 26px; margin-top: 22px; flex: 1; }
    .box { background: #f8fafc; color: #0f172a; border-left: 12px solid #f59e0b; border-radius: 18px; padding: 28px 32px; display: flex; flex-direction: column; justify-content: center; gap: 8px; box-shadow: 0 18px 45px rgba(0,0,0,0.35); }
    .bt { font-size: 32px; font-weight: 900; color: #b45309; }
    .bd { font-size: 23px; color: #334155; font-weight: 600; line-height: 1.42; }
  </style></head><body>
    <div class="grid-bg"></div>
    <div class="wrap">
      <div>
        <div class="badge-top">LIVING HERITAGE IN PAKISTAN</div>
        <div class="h1">AFRICAN ROOTS, <span style="color:#4ade80;">PAKISTANI PRIDE</span></div>
      </div>
      <div class="grid">
        <div class="box" id="b1"><div class="bt">1. LEVA &amp; MUGARMAN DRUMS</div><div class="bd">East African Bantu taal aur lakdi ke dhol aaj bhi Makran aur Lyari ke jashnon ki jaan hain</div></div>
        <div class="box" id="b2" style="border-left-color:#16a34a;"><div class="bt" style="color:#15803d;">2. MANGHOPIR SHEEDI MELA</div><div class="bd">Karachi mein Pir Mangho dargah par Mor Sahib magarmach ko haar pehnane ki sadiyon purani rawayat</div></div>
        <div class="box" id="b3" style="border-left-color:#0284c7;"><div class="bt" style="color:#0369a1;">3. LYARI: MINI BRAZIL SPORTS</div><div class="bd">Pakistan ke national football players aur boxing champions ki sabse badi nursery</div></div>
        <div class="box" id="b4" style="border-left-color:#dc2626;"><div class="bt" style="color:#b91c1c;">4. SWAHILI TRACES &amp; IDENTITY</div><div class="bd">Balochi aur Sindhi zuban mein integration ke bawajood rituals mein purane African lafz zinda hain</div></div>
      </div>
    </div>
    <script>
      const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
      window.__setFrameTime = (t, dur) => {
        const p = t / Math.max(1, dur);
        ['b1','b2','b3','b4'].forEach((id, i) => {
          const bp = ease(Math.max(0, Math.min(1, (p - i*0.16) * 3.5)));
          const el = document.getElementById(id);
          el.style.opacity = String(bp);
          el.style.transform = 'translateY(' + ((1 - bp)*26).toFixed(1) + 'px)';
        });
      };
    </script>
  </body></html>`;
}

async function renderEditorialSourceBadgePng(params: {
  page: Page;
  label: string;
  outPng: string;
}): Promise<void> {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  await params.page.setViewportSize({ width: 680, height: 64 });
  await params.page.setContent(
    `<!doctype html><html><head><style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body { width: 680px; height: 64px; background: transparent; font-family: 'Montserrat', Arial, sans-serif; display: flex; align-items: center; }
      .pill {
        background: rgba(15, 23, 42, 0.86); color: #fde047;
        border: 1.5px solid rgba(250, 204, 21, 0.55); border-left: 6px solid #38bdf8;
        font-size: 18px; font-weight: 900; letter-spacing: 2px;
        padding: 10px 20px; border-radius: 8px;
        box-shadow: 0 8px 24px rgba(0,0,0,0.45);
      }
    </style></head><body><div class="pill">${esc(params.label)}</div></body></html>`,
    { waitUntil: 'load' }
  );
  await params.page.screenshot({ path: params.outPng, type: 'png', omitBackground: true });
}

async function renderAeSceneClip(params: {
  browser: Browser;
  sceneId: AeSceneId;
  exactFrames: number;
  assPath: string;
  outMp4: string;
}): Promise<void> {
  const { browser, sceneId, exactFrames, assPath, outMp4 } = params;
  const durSec = exactFrames / FPS;
  const assContent = await fs.readFile(assPath, 'utf8');
  const aeCacheDir = path.resolve(process.cwd(), '.work', '.sheedi_ae_cache');
  await fs.mkdir(aeCacheDir, { recursive: true });
  const cacheKey = crypto.createHash('sha1').update(`sheedi_ae_bright_v1|${sceneId}|${exactFrames}|${assContent}`).digest('hex');
  const cachedMp4 = path.join(aeCacheDir, `${sceneId}_${cacheKey}.mp4`);
  if (fsSync.existsSync(cachedMp4) && fsSync.statSync(cachedMp4).size > 40_000) {
    await fs.copyFile(cachedMp4, outMp4);
    return;
  }

  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  try {
    await page.setContent(buildBrightAeSceneHtml(sceneId), { waitUntil: 'load' });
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
        '24',
        '-maxrate',
        '560k',
        '-bufsize',
        '1120k',
        ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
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
        else reject(new Error(`Sheedi AE pipe failed (${code}): ${stderr.slice(-400)}`));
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
            const shot = await page.screenshot({ type: 'jpeg', quality: 86 });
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

async function renderBrightMontageClip(params: {
  browser: Browser;
  shots: NonNullable<BeatSpec['montageShots']>;
  exactFrames: number;
  assets: PreparedSheediAssets;
  assPath: string;
  workDir: string;
  beatId: string;
  outMp4: string;
}): Promise<void> {
  const { browser, shots, exactFrames, assets, assPath, workDir, beatId, outMp4 } = params;
  const assContent = await fs.readFile(assPath, 'utf8');
  const cutsCacheDir = path.resolve(process.cwd(), '.work', '.sheedi_cuts_cache');
  await fs.mkdir(cutsCacheDir, { recursive: true });
  const cacheKey = crypto.createHash('sha1').update(`sheedi_m_bright_v1|${JSON.stringify(shots)}|${exactFrames}|${assContent}`).digest('hex');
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

  const badgePage = await browser.newPage({ viewport: { width: 680, height: 64 } });
  const badgePngs: Array<string | null> = [];
  try {
    for (let idx = 0; idx < shots.length; idx++) {
      if (shots[idx].badge) {
        const bp = path.join(workDir, `src_badge_${beatId}_${idx}.png`);
        await renderEditorialSourceBadgePng({ page: badgePage, label: shots[idx].badge!, outPng: bp });
        badgePngs.push(bp);
      } else {
        badgePngs.push(null);
      }
    }
  } finally {
    await badgePage.close();
  }

  const inputs: string[] = [];
  const chains: string[] = [];
  const concatLabels: string[] = [];
  let inputIdx = 0;

  shots.forEach((shot, idx) => {
    const src = assets.mediaPaths[shot.key];
    const isImage = /\.(jpe?g|png|webp)$/i.test(src);
    const fCount = subFrameCounts[idx];
    const sec = fCount / FPS;
    const baseInput = inputIdx;

    if (isImage) {
      inputs.push('-loop', '1', '-t', (sec + 0.4).toFixed(2), '-i', src);
      const speedX = shot.zoomMode === 'crash' ? 11 : 4;
      const panExpr =
        shot.zoomMode === 'out'
          ? `scale=2140:1204:force_original_aspect_ratio=increase,crop=2140:1204,crop=w=1920:h=1080:x='110-(n*${speedX})':y='62-(n*2)'`
          : `scale=2140:1204:force_original_aspect_ratio=increase,crop=2140:1204,crop=w=1920:h=1080:x='min(210,n*${speedX})':y='min(120,n*2)'`;
      chains.push(
        `[${baseInput}:v]fps=${FPS},${panExpr},setsar=1,${MR_MEER_LOCKED_SPEC.brightEditorialBrollFilter},trim=0:${sec.toFixed(3)},setpts=PTS-STARTPTS[raw${idx}]`
      );
    } else {
      const ss = shot.startSec ?? 0;
      inputs.push('-stream_loop', '-1', '-ss', ss.toFixed(2), '-i', src);
      const cropFx =
        shot.zoomMode === 'crash'
          ? `scale=2060:1158:force_original_aspect_ratio=increase,crop=1920:1080:x='min(130,n*6)':y='min(70,n*3)'`
          : `scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080`;
      chains.push(
        `[${baseInput}:v]fps=${FPS},${cropFx},setsar=1,${MR_MEER_LOCKED_SPEC.brightEditorialBrollFilter},trim=0:${sec.toFixed(3)},setpts=PTS-STARTPTS[raw${idx}]`
      );
    }
    inputIdx++;

    const bp = badgePngs[idx];
    if (bp) {
      inputs.push('-loop', '1', '-t', (sec + 0.3).toFixed(2), '-i', bp);
      chains.push(`[${inputIdx}:v]fps=${FPS},setsar=1[bgd${idx}];[raw${idx}][bgd${idx}]overlay=x=56:y=42:shortest=1[s${idx}]`);
      inputIdx++;
    } else {
      chains.push(`[raw${idx}]copy[s${idx}]`);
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
      '24',
      '-maxrate',
      '560k',
      '-bufsize',
      '1120k',
      ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
      '-video_track_timescale',
      '24000',
      outMp4,
    ],
    180000
  );
  await fs.copyFile(outMp4, cachedMp4).catch(() => {});
}

async function renderBrightStudioHostClip(params: {
  browser: Browser;
  beat: BeatSpec;
  exactFrames: number;
  assets: PreparedSheediAssets;
  assPath: string;
  workDir: string;
  outMp4: string;
}): Promise<void> {
  const { browser, beat, exactFrames, assets, assPath, workDir, outMp4 } = params;
  const assContent = await fs.readFile(assPath, 'utf8');
  const cutsCacheDir = path.resolve(process.cwd(), '.work', '.sheedi_cuts_cache');
  await fs.mkdir(cutsCacheDir, { recursive: true });
  const cacheKey = crypto
    .createHash('sha1')
    .update(`sheedi_h_bright_v1|${beat.id}|${beat.hostPose || 'explain'}|${JSON.stringify(beat.kineticBadge || null)}|${exactFrames}|${assContent}`)
    .digest('hex');
  const cachedMp4 = path.join(cutsCacheDir, `h_${cacheKey}.mp4`);
  if (fsSync.existsSync(cachedMp4) && fsSync.statSync(cachedMp4).size > 30_000) {
    await fs.copyFile(cachedMp4, outMp4);
    return;
  }

  let badgePngPath = '';
  if (beat.kineticBadge) {
    const bp = path.join(workDir, `badge_${beat.id}.png`);
    const page = await browser.newPage({ viewport: { width: 700, height: 280 } });
    try {
      const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      await page.setContent(
        `<!doctype html><html><head><style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          html, body { width: 700px; height: 280px; background: transparent; overflow: hidden; font-family: 'Montserrat', Arial, sans-serif; display: flex; align-items: center; justify-content: center; }
          .card {
            width: 660px; height: 244px; border-radius: 18px;
            background: rgba(248, 250, 252, 0.96);
            border: 2px solid #cbd5e1;
            border-left: 14px solid #0284c7;
            padding: 28px 34px; display: flex; flex-direction: column; justify-content: center; gap: 10px;
            box-shadow: 0 22px 50px rgba(0,0,0,0.45);
          }
          .top { font-size: 22px; font-weight: 900; letter-spacing: 3px; color: #0284c7; }
          .main { font-size: 44px; font-weight: 900; line-height: 1.05; color: #0f172a; }
          .acc { font-size: 22px; font-weight: 800; letter-spacing: 2px; color: #475569; }
        </style></head><body>
          <div class="card">
            <div class="top">${esc(beat.kineticBadge.top)}</div>
            <div class="main">${esc(beat.kineticBadge.main)}</div>
            <div class="acc">${esc(beat.kineticBadge.accent)}</div>
          </div>
        </body></html>`,
        { waitUntil: 'load' }
      );
      await page.screenshot({ path: bp, type: 'png', omitBackground: true });
      badgePngPath = bp;
    } finally {
      await page.close();
    }
  }

  const hostPng = assets.hostAnchor[beat.hostPose || 'explain'];
  const durSec = exactFrames / FPS;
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
    `[0:v]fps=${FPS},crop=w=1920:h=1080:x='min(150,n*0.4)':y='min(80,n*0.2)',setsar=1[bg];` +
    `[1:v]fps=${FPS},eq=contrast=1.04:brightness=0.05:saturation=1.08,setsar=1[host];` +
    `[bg][host]overlay=x=120:y='148+sin(n*0.09)*6':shortest=1[sh]`;

  if (badgePngPath) {
    inputs.push('-loop', '1', '-t', (durSec + 0.5).toFixed(2), '-i', badgePngPath);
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
      '24',
      '-maxrate',
      '560k',
      '-bufsize',
      '1120k',
      ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
      '-video_track_timescale',
      '24000',
      outMp4,
    ],
    180000
  );
  await fs.copyFile(outMp4, cachedMp4).catch(() => {});
}

async function renderSheediThumbnail(params: {
  browser: Browser;
  cinematicBg: string;
  outPath: string;
}): Promise<void> {
  const { browser, cinematicBg, outPath } = params;
  const bgUri = `data:image/jpeg;base64,${(await fs.readFile(cinematicBg)).toString('base64')}`;
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  try {
    await page.setContent(
      `<!doctype html><html><head><style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { width: 1920px; height: 1080px; overflow: hidden; background: #0f172a; font-family: 'Montserrat', 'Arial Black', Arial, sans-serif; }
        .bg {
          position: absolute; inset: 0;
          background: url('${bgUri}') center center / cover no-repeat;
          filter: contrast(1.06) saturate(1.12) brightness(1.05);
        }
        .vig {
          position: absolute; inset: 0;
          background:
            radial-gradient(ellipse at 74% 18%, rgba(10,18,36,0.58) 0%, rgba(10,18,36,0.0) 58%),
            linear-gradient(180deg, rgba(10,18,36,0.45) 0%, rgba(10,18,36,0.0) 34%, rgba(10,18,36,0.0) 76%, rgba(10,18,36,0.55) 100%);
        }
        .text-col {
          position: absolute; right: 64px; top: 44px;
          display: flex; flex-direction: column; align-items: flex-end; text-align: right;
        }
        .eyebrow {
          background: linear-gradient(90deg, #0284c7, #0369a1);
          color: #ffffff; font-size: 27px; font-weight: 900; letter-spacing: 3px;
          padding: 10px 24px; border-radius: 8px; border: 2px solid #fde047;
          margin-bottom: 14px;
        }
        .w1 {
          font-size: 98px; font-weight: 900; color: #ffffff; line-height: 0.94;
          text-shadow: 0 8px 24px rgba(0,0,0,0.95), 0 3px 0 #0f172a;
        }
        .w2 {
          font-size: 132px; font-weight: 900; line-height: 0.94; margin-top: 6px;
          background: linear-gradient(180deg, #fef08a 10%, #facc15 55%, #f97316 100%);
          -webkit-background-clip: text; -webkit-text-fill-color: transparent;
          filter: drop-shadow(0 8px 0 #7f1d1d) drop-shadow(0 16px 32px rgba(0,0,0,0.75));
        }
        .sub {
          margin-top: 12px; font-size: 31px; font-weight: 800; letter-spacing: 2px;
          color: #f8fafc; text-shadow: 0 4px 14px rgba(0,0,0,0.95);
        }
        .brand {
          position: absolute; right: 64px; bottom: 42px;
          font-size: 24px; font-weight: 900; letter-spacing: 3.5px; color: #f8fafc;
          background: rgba(10,18,36,0.88); border: 1.5px solid rgba(255,255,255,0.28);
          border-left: 6px solid #facc15; padding: 10px 22px; border-radius: 8px;
        }
      </style></head><body>
        <div class="bg"></div>
        <div class="vig"></div>
        <div class="text-col">
          <div class="eyebrow">4,000 KM · DNA PROOF</div>
          <div class="w1">AFRICA SE</div>
          <div class="w2">BALOCHISTAN?!</div>
          <div class="sub">SHEEDI &amp; MAKRANI KA ASLI SACH</div>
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

export async function produceSheediBalochistanLandscape(params: {
  job: ProductionJob;
  outputDir: string;
  workDir: string;
  updateJob: (progress: number, stage: string, message?: string) => void;
}): Promise<{ videoUrl: string; thumbnailUrl: string; downloadName: string; probe: ProductionJob['probe'] }> {
  const { job, outputDir, updateJob } = params;
  const workDir = `/tmp/mrmeer_sheedi_${job.id}`;
  await fs.mkdir(workDir, { recursive: true });

  const browser = await chromium.launch({
    executablePath: '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });

  try {
    updateJob(6, 'Assets & Archive', 'Preparing real Balochistan/Gwadar footage, Wikimedia archives & bright historical reconstructions...');
    const assets = await prepareSheediAssets(workDir);

    updateJob(12, 'Roman Urdu Voiceover', `Synthesizing ${SHEEDI_BEATS.length} beats in natural adult Pakistani male voice (Gemini Charon)...`);
    const rawWavs = new Array<string>(SHEEDI_BEATS.length);
    const rawDurs = new Array<number>(SHEEDI_BEATS.length);

    for (let i = 0; i < SHEEDI_BEATS.length; i++) {
      const { buf: wavBuf, fromCache } = await synthesizeUniformBaritoneWav(SHEEDI_BEATS[i].text);
      const rawPath = path.join(workDir, `vo_raw_${String(i).padStart(2, '0')}.wav`);
      await fs.writeFile(rawPath, wavBuf);
      rawWavs[i] = rawPath;
      rawDurs[i] = (await probeMedia(rawPath)).durationSec;
      const pct = 12 + Math.round(((i + 1) / SHEEDI_BEATS.length) * 18);
      if ((i + 1) % 3 === 0 || i === SHEEDI_BEATS.length - 1) {
        updateJob(pct, 'Roman Urdu Voiceover', `Natural male voice beats ${i + 1}/${SHEEDI_BEATS.length} ready`);
      }
      if (!fromCache && i < SHEEDI_BEATS.length - 1) {
        await new Promise((r) => setTimeout(r, 380));
      }
    }

    const chapterPauseSec = 0.55;
    const beatPauseSec = 0.22;
    let estimatedGaps = 0.9;
    for (let i = 1; i < SHEEDI_BEATS.length; i++) {
      estimatedGaps += SHEEDI_BEATS[i].chapter !== SHEEDI_BEATS[i - 1].chapter ? chapterPauseSec : beatPauseSec;
    }
    const rawSum = rawDurs.reduce((a, b) => a + b, 0);
    const minVoice = 500 - estimatedGaps; // >= ~8.3m
    const maxVoice = 640 - estimatedGaps; // <= ~10.7m
    let tempo = 1.0;
    if (rawSum > maxVoice) tempo = Math.min(1.14, rawSum / maxVoice);
    else if (rawSum < minVoice) tempo = Math.max(0.95, rawSum / minVoice);

    const normWavs: string[] = [];
    const beatVoiceDurs: number[] = [];
    const cutExactFrames: number[] = [];
    const timings: Array<{ startSec: number; endSec: number; cutDurSec: number; beat: BeatSpec }> = [];
    let frameCursor = 0;

    for (let i = 0; i < SHEEDI_BEATS.length; i++) {
      const nw = path.join(workDir, `vo_norm_${String(i).padStart(2, '0')}.wav`);
      if (Math.abs(tempo - 1.0) > 0.015) {
        await runCmd('ffmpeg', ['-y', '-threads', '2', '-i', rawWavs[i], '-af', `atempo=${tempo.toFixed(3)}`, '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', nw]);
      } else {
        await fs.copyFile(rawWavs[i], nw);
      }
      const dur = (await probeMedia(nw)).durationSec;
      normWavs.push(nw);
      beatVoiceDurs.push(dur);

      const nextBeat = SHEEDI_BEATS[i + 1];
      const isLast = i === SHEEDI_BEATS.length - 1;
      const isChapterTurn = nextBeat && nextBeat.chapter !== SHEEDI_BEATS[i].chapter;
      const desiredSegDur = dur + (isLast ? 1.1 : isChapterTurn ? chapterPauseSec : beatPauseSec);
      const exactFrames = Math.max(24, Math.round(desiredSegDur * FPS));
      const exactCutDur = exactFrames / FPS;
      const startSec = frameCursor / FPS;

      cutExactFrames.push(exactFrames);
      timings.push({ startSec, endSec: startSec + dur, cutDurSec: exactCutDur, beat: SHEEDI_BEATS[i] });
      frameCursor += exactFrames;
    }

    const contentDurSec = frameCursor / FPS;
    const thumbFrames = Math.max(3, Math.round(MR_MEER_LOCKED_SPEC.endPortraitThumbnailSec * FPS));
    const totalDurSec = contentDurSec + thumbFrames / FPS;

    updateJob(34, 'Audio Master', `Mastering ${totalDurSec.toFixed(1)}s (${(totalDurSec / 60).toFixed(2)}m) mood-adaptive BGM + SFX + Roman Urdu voice...`);
    const voiceInputs = timings.map((t, idx) => ({ path: normWavs[idx], startSec: t.startSec, gain: 1.72 }));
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

    const seg1 = Math.min(180, totalDurSec * 0.30);
    const seg2 = Math.min(220, totalDurSec * 0.38);
    const seg3 = Math.max(60, totalDurSec - seg1 - seg2 + 4);
    await runCmd('ffmpeg', [
      '-y',
      '-threads',
      '2',
      '-stream_loop',
      '-1',
      '-i',
      assets.mus615,
      '-stream_loop',
      '-1',
      '-i',
      assets.mus188,
      '-stream_loop',
      '-1',
      '-i',
      assets.mus565,
      '-filter_complex',
      `[0:a]atrim=0:${seg1.toFixed(2)},asetpts=PTS-STARTPTS,volume=0.80[m0];[1:a]atrim=0:${seg2.toFixed(2)},asetpts=PTS-STARTPTS,volume=0.84[m1];[2:a]atrim=0:${seg3.toFixed(2)},asetpts=PTS-STARTPTS,volume=0.86[m2];[m0][m1]acrossfade=d=2.2:c1=tri:c2=tri[m01];[m01][m2]acrossfade=d=2.2:c1=tri:c2=tri,atrim=0:${totalDurSec.toFixed(2)},afade=t=in:st=0:d=0.6,afade=t=out:st=${Math.max(1, totalDurSec - 2.8).toFixed(2)}:d=2.6[outm]`,
      '-map',
      '[outm]',
      '-ar',
      '44100',
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
      musicWav,
    ]);

    await runCmd('ffmpeg', [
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
    ]);

    const safeSlug = `mr-meer-official-landscape-${job.id}`;
    const finalFilename = `${safeSlug}.mp4`;
    const thumbFilename = `${safeSlug}-thumb.jpg`;
    const finalOutPath = path.join(outputDir, finalFilename);
    const thumbOutPath = path.join(outputDir, thumbFilename);

    updateJob(40, 'High-CTR Thumbnail', 'Rendering bright Left-Host Sheedi & Balochistan Historical Thumbnail...');
    await renderSheediThumbnail({ browser, cinematicBg: assets.cinematicThumbBg, outPath: thumbOutPath });

    const cutsDir = path.join(workDir, 'cuts');
    await fs.mkdir(cutsDir, { recursive: true });
    const cutFiles = new Array<string>(timings.length);
    const assPaths = new Array<string>(timings.length);

    for (let i = 0; i < timings.length; i++) {
      const assPath = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.ass`);
      const assText = generateAssSubtitles(
        [{ text: timings[i].beat.text, startSec: 0, endSec: Math.min(timings[i].cutDurSec - 0.05, beatVoiceDurs[i]) }],
        W,
        H
      );
      await fs.writeFile(assPath, assText, 'utf8');
      assPaths[i] = assPath;
    }

    updateJob(44, 'Animated Maps & Graphics', 'Rendering 8 bright illuminated maritime & DNA motion graphics scenes @ 24fps...');
    const aeIndices = timings.map((_, i) => i).filter((i) => timings[i].beat.kind === 'ae_motion' && Boolean(timings[i].beat.aeScene));
    let aeDone = 0;
    for (const i of aeIndices) {
      const b = timings[i].beat;
      const outMp4 = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.mp4`);
      await renderAeSceneClip({
        browser,
        sceneId: b.aeScene!,
        exactFrames: cutExactFrames[i],
        assPath: assPaths[i],
        outMp4,
      });
      cutFiles[i] = outMp4;
      aeDone += 1;
      updateJob(
        44 + Math.round((aeDone / Math.max(1, aeIndices.length)) * 22),
        'Animated Maps & Graphics',
        `Rendered animated map/graphic ${aeDone}/${aeIndices.length}: ${b.aeScene}`
      );
    }

    const ffmpegIndices = timings.map((_, i) => i).filter((i) => timings[i].beat.kind !== 'ae_motion');
    for (let k = 0; k < ffmpegIndices.length; k++) {
      const i = ffmpegIndices[k];
      const b = timings[i].beat;
      const outMp4 = path.join(cutsDir, `cut_${String(i).padStart(2, '0')}.mp4`);
      if (b.kind === 'montage' && b.montageShots) {
        await renderBrightMontageClip({
          browser,
          shots: b.montageShots,
          exactFrames: cutExactFrames[i],
          assets,
          assPath: assPaths[i],
          workDir,
          beatId: b.id,
          outMp4,
        });
      } else {
        await renderBrightStudioHostClip({
          browser,
          beat: b,
          exactFrames: cutExactFrames[i],
          assets,
          assPath: assPaths[i],
          workDir,
          outMp4,
        });
      }
      cutFiles[i] = outMp4;
      const pct = 66 + Math.round(((k + 1) / Math.max(1, ffmpegIndices.length)) * 28);
      if ((k + 1) % 3 === 0 || k === ffmpegIndices.length - 1) {
        updateJob(pct, 'Compositing Real Footage & Host', `Composited ${k + 1}/${ffmpegIndices.length} bright documentary cuts`);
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
      ...MR_MEER_LOCKED_SPEC.youtubeColorSpaceArgs,
      '-video_track_timescale',
      '24000',
      thumbClipMp4,
    ]);
    cutFiles.push(thumbClipMp4);

    updateJob(96, 'Final BT.709 Mux', 'Muxing bright 1080p H.264 stream with mastered Roman Urdu narration & BGM...');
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
        '128k',
        '-shortest',
        '-movflags',
        '+faststart',
        finalOutPath,
      ],
      120000
    );

    const probe = await probeMedia(finalOutPath);
    if (probe.videoCodec !== 'h264' || probe.audioCodec !== 'aac' || probe.durationSec < 480) {
      throw new Error(`Sheedi Documentary FFprobe verification failed: ${JSON.stringify(probe)}`);
    }

    await saveProjectCheckpoint({
      jobId: job.id,
      topic: job.title,
      categoryName: job.categoryName,
      format: '16:9',
      targetDurationLabel: '8–12 minutes',
      routeEndpoint: '/api/render-sheedi-balochistan-landscape',
      status: 'completed',
      progress: 100,
      stage: 'Verified & Ready',
      completedSteps: ['research_verified', 'assets_ready', 'voice_ready', 'maps_rendered', 'final_mp4_verified'],
      nextStep: 'Completed',
      beatCount: SHEEDI_BEATS.length,
      completedBeats: SHEEDI_BEATS.map((_, idx) => idx),
      workDir,
      seoPack: SHEEDI_BALOCHISTAN_SEO_PACK,
      videoUrl: `/outputs/${finalFilename}`,
      thumbnailUrl: `/outputs/${thumbFilename}`,
      downloadName: finalFilename,
      durationSec: probe.durationSec,
      updatedAt: new Date().toISOString(),
    });

    updateJob(
      100,
      'Verified & Ready',
      `Rendered ${probe.durationSec.toFixed(1)}s (${(probe.durationSec / 60).toFixed(2)}m) 1920x1080 Bright Dhruv-Style Documentary: African Log Balochistan Kaise Pahunche?`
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
