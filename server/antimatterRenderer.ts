import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import { synthesizeVoiceWav } from './gemini.ts';
import { generateAssSubtitles, probeMedia, runCmd } from './media.ts';
import { MR_MEER_LOCKED_SPEC } from './mrMeerConfig.ts';
import type { ProductionJob } from './types.ts';

export const ANTIMATTER_SEO_PACK: YouTubeSeoPack = {
  titles: [
    'Antimatter: $62.5 Trillion Per Gram! Sona Aur Heera Iske Aage Bekar Kyun Hain? 🤯',
    'Duniya Ka Sabse Mehnga Maadda — 1 Gram Antimatter Banane Mein Poori Duniya Bik Jaye! ⚛️',
    'Kya 1 Gram Antimatter Poora Shehar Tabah Kar Sakta Hai? Science Ki Sabse Badi Mystery!',
  ],
  description:
    'Zara ek second ke liye imagine karein... aapke haath par namak ke ek zarre se bhi chhota particle rakha ho, aur uski qeemat 62.5 Trillion Dollars yaani poori duniya ke sone, heere aur economy se bhi zyada ho! Aaj ki is special Mr Meer Official documentary mein hum jaanenge Antimatter ki poori haqeeqat: Paul Dirac ki 1928 discovery se lekar Geneva ke CERN 27-kilometer Large Hadron Collider tak, akhir 1 gram antimatter banana itna mushkil kyun hai, yeh sirf 1 gram mein 43 Kiloton nuclear blast jitni energy kaise nikalta hai, aur NASA iski madad se Mars ka safar sirf 35 se 40 dinon mein kaise poora karna chahta hai!\n\nAapke khayal mein agar future mein antimatter aasani se ban gaya toh insaniyat isay clean space energy ke liye use karegi ya khatarnak hathiyar banane ke liye? Aur agar aapko sirf 1 milligram antimatter mil jaye toh aap kya karenge? Comment mein zaroor batayein aur Mr Meer Official ko SUBSCRIBE karein! 🔔\n\nChannel: Mr Meer Official (@MRMEEROFFICIAL)\n\n#Antimatter #MrMeerOfficial #ScienceFactsUrdu #FactsInRomanUrdu #CERN #SpaceDocumentary #AmazingFacts #PhysicsFacts #ZemTVStyle #UrduDocumentary',
  tags: 'mr meer official, antimatter in urdu, antimatter 62 trillion dollar, duniya ka sabse mehnga madda, most expensive substance in the world, cern large hadron collider urdu, antimatter vs matter urdu, science documentary in roman urdu, space facts urdu, zemtv style documentary, nasa antimatter rocket, nuclear energy vs antimatter, amazing facts in urdu, unknown science mysteries',
  hashtags: ['#Antimatter', '#MrMeerOfficial', '#ScienceInUrdu', '#CERN', '#DocumentaryUrdu'],
  pinnedComment:
    'Agar aapko kisi tarah sirf 1 milligram Antimatter mil jaye, toh aap usay bech kar duniya ke ameer tareen insaan banenge ya science ko donate karenge? 👇⚛️ Comment mein batayein!',
};

interface BeatSpec {
  id: string;
  chapter: string;
  text: string;
  visualType: 'video' | 'plate';
  visualKey: string;
  clipStartSec?: number;
  grade?: string;
  overlayKey?: string;
  sfxOnStart?: 'riser' | 'boom' | 'pulse' | 'chime' | 'whoosh_deep' | 'whoosh_fast' | 'impact' | 'slide' | 'select';
}

interface AntimatterAssets {
  mus188: string;
  mus565: string;
  mus615: string;
  sfxBoom: string;
  sfxRiser: string;
  sfxPulse: string;
  sfxChime: string;
  sfxWhooshDeep: string;
  sfxWhooshFast: string;
  sfxImpact: string;
  sfxSlide: string;
  sfxSelect: string;
  videos: Record<string, string>;
  plates: Record<string, string>;
}

const W = 1920;
const H = 1080;
const FPS = MR_MEER_LOCKED_SPEC.fps; // 24

const DOCUMENTARY_BEATS: BeatSpec[] = [
  // CHAPTER 1 — HOOK & $62.5 TRILLION SHOCK
  {
    id: 'b01_hook',
    chapter: '01 · THE $62 TRILLION PARADOX',
    text: 'Zara ek second ke liye imagine karein, aapke haath mein namak ke ek chhote daane se bhi kam wazan ki koi cheez rakhi hai. Lekin agar aap usay bechne niklein, toh poori duniya ke tamam mulkon ka khazana, saara sona, aur tamam heere mila kar bhi uski qeemat ada nahi kar sakte!',
    visualType: 'plate',
    visualKey: 'trap_hero',
    overlayKey: 'gfx_hook_price',
    sfxOnStart: 'riser',
  },
  {
    id: 'b02_intro',
    chapter: '01 · THE $62 TRILLION PARADOX',
    text: 'Assalam-o-Alaikum dosto, aap dekh rahe hain Mr Meer Official. Aaj hum aapko science ki us sabse pur-asraar aur khatarnak haqeeqat ke andar lekar ja rahe hain jisko dunya Antimatter kehti hai. Ek aisa maadda jiske sirf ek gram ki qeemat taqreeban baasath kharab dollar yaani sixty two point five trillion dollars lagayi jaati hai!',
    visualType: 'video',
    visualKey: 'vid_sci_1',
    clipStartSec: 2.0,
    sfxOnStart: 'boom',
  },
  {
    id: 'b03_gold_diamond',
    chapter: '01 · THE $62 TRILLION PARADOX',
    text: 'Hum aksar samajhte hain ke chaubis carat sona, platinum, ya duniya ka sabse nayab heera insaniyat ki sabse qeemti cheez hai. Sone ka ek gram pachaasi dollar ke aas paas hota hai, platinum is se sasta hai, aur sabse mehnga radioactive element Californium bhi sattais million dollar per gram par ruk jata hai.',
    visualType: 'video',
    visualKey: 'vid_gold_1',
    clipStartSec: 0.5,
    sfxOnStart: 'whoosh_fast',
  },
  {
    id: 'b04_comparison_vault',
    chapter: '01 · THE $62 TRILLION PARADOX',
    text: 'Lekin antimatter in sab ko peeche chhod deta hai. Agar poori zameen ki saari gold mines aur bank vaults ko ek tarazu mein rakha jaye, aur doosri taraf sirf ek gram antimatter rakh diya jaye, toh qeemat ke hisab se woh ek gram akela poori zameen ki daulat par bhari padega. Aakhir ismein aisa kya khaas hai?',
    visualType: 'plate',
    visualKey: 'gold_vault',
    overlayKey: 'gfx_hook_price',
    sfxOnStart: 'slide',
  },

  // CHAPTER 2 — WHAT IS ANTIMATTER? (1928–1932 DISCOVERY)
  {
    id: 'b05_matter_mirror',
    chapter: '02 · THE MIRROR UNIVERSE',
    text: 'Is raaz ko samajhne ke liye humein waqt mein taqreeban sau saal peeche jana hoga. Aap jis phone par yeh video dekh rahe hain, jis kursi par baithe hain, aur jis hawa mein saans le rahe hain, yeh sab normal matter ke atoms se bana hai. Har atom ke beech mein positive protons aur bahar negative electrons ghoomte hain.',
    visualType: 'video',
    visualKey: 'vid_lab_1',
    clipStartSec: 3.0,
    sfxOnStart: 'whoosh_deep',
  },
  {
    id: 'b06_dirac_1928',
    chapter: '02 · THE MIRROR UNIVERSE',
    text: 'Saal unnees sau athais mein British scientist Paul Dirac quantum physics ki equations solve kar rahe thay. Achanak unki math ne ek ajeeb ishara diya: bilkul har number ke positive aur negative square root ki tarah, kainat mein har particle ka ek bilkul ulta hum-shakal yaani mirror twin bhi hona chahiye!',
    visualType: 'video',
    visualKey: 'vid_sci_2',
    clipStartSec: 1.5,
    overlayKey: 'gfx_mirror_atom',
    sfxOnStart: 'pulse',
  },
  {
    id: 'b07_anderson_1932',
    chapter: '02 · THE MIRROR UNIVERSE',
    text: 'Pehle toh kisi ne yaqeen nahi kiya, lekin chaar saal baad unnees sau battis mein Carl Anderson ne aasmani cosmic rays mein isay sach mein pakad liya. Unhon ne dekha ek aisa particle jiska wazan bilkul electron jaisa tha, magar uska electrical charge negative ke bajaye positive tha. Iska naam rakha gaya Positron — kainat ka pehla antimatter particle!',
    visualType: 'video',
    visualKey: 'vid_space_2',
    clipStartSec: 1.0,
    overlayKey: 'gfx_mirror_atom',
    sfxOnStart: 'chime',
  },
  {
    id: 'b08_anti_world',
    chapter: '02 · THE MIRROR UNIVERSE',
    text: 'Yani jis tarah normal hydrogen mein ek positive proton aur ek negative electron hota hai, bilkul uske bar-aks antihydrogen mein ek negative antiproton aur ek positive positron hota hai. Yeh bilkul aisa hai jaise aap kisi shishe ke samne khade hon: dikhne mein same, magar andar se har electrical charge bilkul ulta!',
    visualType: 'video',
    visualKey: 'vid_lab_2',
    clipStartSec: 1.5,
    sfxOnStart: 'slide',
  },

  // CHAPTER 3 — CERN & THE 27 KM TUNNEL (WHY $62.5T?)
  {
    id: 'b09_why_expensive',
    chapter: '03 · INSIDE CERN GENEVA',
    text: 'Ab sawaal yeh uthta hai ke agar antimatter science ko pehle hi mil chuka hai, toh iska ek gram baasath trillion dollar ka kyun hai? Kya yeh kisi ghaib ki kaan se khoda jata hai? Bilkul nahi! Zameen par qudrati taur par antimatter nahi tik sakta, isliye insaan ko isay atom ba-atom khud banana padta hai!',
    visualType: 'video',
    visualKey: 'vid_gold_2',
    clipStartSec: 1.5,
    sfxOnStart: 'riser',
  },
  {
    id: 'b10_cern_lhc',
    chapter: '03 · INSIDE CERN GENEVA',
    text: 'Duniya mein is waqt sirf chand jagahon par yeh kaam hota hai, aur unka sabse bada markaz Switzerland aur France ke border par Geneva mein waqia CERN hai. Zameen se taqreeban sau meter neeche yahan sattais kilometer lambi ek gol surang bani hui hai jisko Large Hadron Collider kehte hain.',
    visualType: 'plate',
    visualKey: 'cern_tunnel',
    overlayKey: 'gfx_cern_lhc',
    sfxOnStart: 'boom',
  },
  {
    id: 'b11_collision_recipe',
    chapter: '03 · INSIDE CERN GENEVA',
    text: 'Is surang ke andar taaqatwar superconducting magnets lagaye gaye hain jo minus do sau ikhattar degree Celsius par kaam karte hain. Scientists protons ko roshni ki raftaar ke ninyanwe ashariya ninyanwe feesad speed par ghumate hain aur phir unhein ek metal target se takrate hain. Is bhayanak takrao ke malbe mein kahin ja kar chand antiprotons paida hote hain.',
    visualType: 'video',
    visualKey: 'vid_lab_3',
    clipStartSec: 2.0,
    overlayKey: 'gfx_cern_lhc',
    sfxOnStart: 'impact',
  },
  {
    id: 'b12_penning_trap',
    chapter: '03 · INSIDE CERN GENEVA',
    text: 'Lekin asal musibat toh ab shuru hoti hai! Aap antimatter ko kisi steel, shishe, ya titanium ke bartan mein nahi rakh sakte. Kyunke jis lamhe antimatter kisi normal atom ko chhoota hai — chahe woh hawa ka ek zarra hi kyun na ho — dono usi waqt fana ho kar khalis roshni aur radiation mein tabdeel ho jaate hain!',
    visualType: 'plate',
    visualKey: 'trap_hero',
    sfxOnStart: 'pulse',
  },
  {
    id: 'b13_magnetic_bottle',
    chapter: '03 · INSIDE CERN GENEVA',
    text: 'Isi liye scientists Penning Trap naam ki ek khaas magnetic vacuum bottle banate hain. Iske andar na hawa hoti hai aur na koi deewar antimatter ko touch karti hai — balki taaqatwar magnetic aur electric fields usay khala mein hawa ke beech latka kar rakhti hain. Zara si bijli band hui, aur saara antimatter ek second mein gayab!',
    visualType: 'video',
    visualKey: 'vid_sci_1',
    clipStartSec: 8.0,
    sfxOnStart: 'slide',
  },
  {
    id: 'b14_production_rate',
    chapter: '03 · INSIDE CERN GENEVA',
    text: 'Ab hairaan karne wala hisaab sunein: CERN ki poori machine ko chalane mein ek chhote shehar jitni bijli kharch hoti hai, aur poori tareekh mein insaniyat aaj tak kul mila kar bees nanogram se bhi kam antimatter bana saki hai! NASA ke andaze ke mutabiq agar aaj ke tareeqe se poora ek gram banana ho, toh hazaron saal aur baasath kharab dollar lag jayenge.',
    visualType: 'video',
    visualKey: 'vid_earth_2',
    clipStartSec: 2.0,
    overlayKey: 'gfx_cern_lhc',
    sfxOnStart: 'whoosh_deep',
  },

  // CHAPTER 4 — 100% E = MC² ENERGY & EXPLOSIVE SCALE
  {
    id: 'b15_annihilation',
    chapter: '04 · THE 100% ENERGY ENGINE',
    text: 'Lekin itni mehnat aur kharch ke bawajood scientists iske peeche kyun pade hain? Iska jawab Einstein ki mashhoor equation E equals m c squared mein chhupa hai! Jab aap koyla ya petrol jalate hain, toh uske wazan ka lakhwan hissa bhi energy mein nahi badalta. Jab nuclear atom bomb phat-ta hai, toh woh bhi sirf ek feesad se kam mass ko energy banata hai.',
    visualType: 'plate',
    visualKey: 'annihilation',
    overlayKey: 'gfx_emc2_power',
    sfxOnStart: 'riser',
  },
  {
    id: 'b17_hiroshima_scale',
    chapter: '04 · THE 100% ENERGY ENGINE',
    text: 'Iski taaqat ka andaza is baat se lagayein ke agar sirf aadha gram antimatter aur aadha gram aam maadda aapas mein mil jayein, toh unka kul wazan sirf ek gram hoga — lekin nikalne wali energy taqreeban taintalees kiloton T N T ke barabar hogi! Yaani doosri jang-e-azeem mein Hiroshima par girne wale atom bomb se taqreeban dugni tabahi sirf ek chhote capsule mein!',
    visualType: 'video',
    visualKey: 'vid_boom_2',
    clipStartSec: 0.4,
    overlayKey: 'gfx_1gram_blast',
    sfxOnStart: 'impact',
  },

  // CHAPTER 5 — SPACE TRAVEL & MEDICAL MIRACLES (PET SCANS & MARS)
  {
    id: 'b19_pet_scan_hospitals',
    chapter: '05 · HEALING TODAY · MARS TOMORROW',
    text: 'Aur sabse hairaan kun baat yeh hai ke antimatter sirf sci-fi filmon ya CERN ki lab tak mehdood nahi hai — balki aaj ke modern hospitals mein bhi yeh rozana insani jaanein bacha raha hai! Kya aapne kabhi P E T scan yaani Positron Emission Tomography ka naam suna hai?',
    visualType: 'video',
    visualKey: 'vid_sci_2',
    clipStartSec: 7.0,
    overlayKey: 'gfx_mars_pet',
    sfxOnStart: 'chime',
  },
  {
    id: 'b20_medical_positrons',
    chapter: '05 · HEALING TODAY · MARS TOMORROW',
    text: 'Cancer aur dimaag ki bimariyon ka pata lagane ke liye doctors mareez ke jism mein ek mehfooz radioactive tracer dete hain jo nanhe positrons nikalta hai. Jaise hi woh positrons body ke electrons se takrate hain, unse halki gamma rays nikalti hain jinhein machine parh kar tumor ki bilkul sahi tasveer bana leti hai.',
    visualType: 'video',
    visualKey: 'vid_lab_2',
    clipStartSec: 5.5,
    overlayKey: 'gfx_mars_pet',
    sfxOnStart: 'slide',
  },
  {
    id: 'b21_nasa_mars_problem',
    chapter: '05 · HEALING TODAY · MARS TOMORROW',
    text: 'Ab nazar daalein space par! Aaj ke chemical rockets se agar humein Mars yaani Mirreekh par jana ho, toh ek taraf ke safar mein saat se nau maheene lag jaate hain. Itne lambe safar mein astronauts khatarnak cosmic radiation aur haddiyon ki kamzori ka shikar ho sakte hain.',
    visualType: 'video',
    visualKey: 'vid_rocket_1',
    clipStartSec: 1.5,
    sfxOnStart: 'whoosh_deep',
  },
  {
    id: 'b22_antimatter_starship',
    chapter: '05 · HEALING TODAY · MARS TOMORROW',
    text: 'NASA aur aerospace engineers maante hain ke agar ek antimatter rocket engine ban jaye, toh sirf chand milligram antimatter se itni thrust mil sakti hai ke Mars ka nau maheene ka safar simat kar sirf paintis se chaalis dinon mein poora ho jaye! Aur hamare nazdeek tareen sitaare Alpha Centauri tak pahunchne ka khwab bhi haqeeqat ban sakega.',
    visualType: 'plate',
    visualKey: 'starship',
    overlayKey: 'gfx_mars_pet',
    sfxOnStart: 'riser',
  },

  // CHAPTER 6 — THE COSMIC MYSTERY & COMMENT QUESTION CTA
  {
    id: 'b23_big_bang_mystery',
    chapter: '06 · THE UNSOLVED COSMIC RIDDLE',
    text: 'Lekin aakhir mein physics ka sabse bada sawal abhi bhi lajawab hai. Scientists maante hain ke jab Big Bang ke waqt kainat wajood mein aayi, toh matter aur antimatter bilkul barabar miqdar mein paida hue thay. Us hisaab se dono ko aapas mein takra kar poori kainat ko khali roshni mein badal dena chahiye tha.',
    visualType: 'video',
    visualKey: 'vid_space_1',
    clipStartSec: 2.0,
    sfxOnStart: 'pulse',
  },
  {
    id: 'b24_why_we_exist',
    chapter: '06 · THE UNSOLVED COSMIC RIDDLE',
    text: 'Phir aisa kya hua ke ek billion antimatter particles ke muqable mein normal matter ka sirf ek izafi particle bach gaya — aur usi ek bache hue hisse se yeh sitaare, yeh zameen, aur hum sab wajood mein aaye? CERN ke scientists aaj bhi is raaz ko dhoondh rahe hain, kyunke iska jawab hamari poori tareekh badal dega.',
    visualType: 'video',
    visualKey: 'vid_diamond_1',
    clipStartSec: 0.5,
    sfxOnStart: 'whoosh_fast',
  },
  {
    id: 'b25_question_cta',
    chapter: '06 · YOUR VERDICT · MR MEER OFFICIAL',
    text: 'Ab ek dilchasp sawal aapke liye: agar future mein antimatter aasani se ban gaya, toh kya insaniyat isay space travel aur clean energy ke liye use karegi ya hathiyar banane ke liye? Aur agar aapko sirf ek milligram mil jaye toh kya karenge? Comment mein zaroor batayein, video ko like karein aur Mr Meer Official ko subscribe karna na bhulein!',
    visualType: 'video',
    visualKey: 'vid_rocket_2',
    clipStartSec: 1.5,
    overlayKey: 'gfx_question_cta',
    sfxOnStart: 'chime',
  },
];

async function prepareAntimatterAssets(workDir: string): Promise<AntimatterAssets> {
  const cacheDir = path.resolve(process.cwd(), '.work', 'real_media_antimatter');
  const sharedDir = path.resolve(process.cwd(), '.work', 'real_media');

  const reqFile = (p: string) => {
    if (!fsSync.existsSync(p) || fsSync.statSync(p).size < 2048) {
      throw new Error(`Missing cached media asset: ${p}`);
    }
    return p;
  };

  const imgDir = path.resolve(process.cwd(), 'src', 'assets', 'images');
  const findImg = async (prefix: string) => {
    const files = await fs.readdir(imgDir);
    const match = files.find((f) => f.startsWith(prefix));
    if (!match) throw new Error(`Missing cinema plate: ${prefix}`);
    return path.join(imgDir, match);
  };

  const [trap_hero, cern_tunnel, gold_vault, annihilation, starship] = await Promise.all([
    findImg('antimatter_trap_hero_'),
    findImg('cern_collider_tunnel_'),
    findImg('gold_diamond_antimatter_vault_'),
    findImg('annihilation_energy_flash_'),
    findImg('antimatter_starship_space_'),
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
      `atrim=start=${st.toFixed(2)}:duration=${dur.toFixed(2)},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.02,afade=t=out:st=${Math.max(0.05, dur - 0.14).toFixed(2)}:d=0.14,volume=${vol.toFixed(2)}`,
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

  const sfxBoom = await trimSfx(reqFile(path.join(cacheDir, 'sfx_boom.mp3')), 'sfx_boom.wav', 0.0, 2.2, 0.95);
  const sfxRiser = await trimSfx(reqFile(path.join(cacheDir, 'sfx_riser.mp3')), 'sfx_riser.wav', 0.0, 2.6, 0.90);
  const sfxPulse = await trimSfx(reqFile(path.join(cacheDir, 'sfx_pulse.mp3')), 'sfx_pulse.wav', 0.0, 1.8, 0.85);
  const sfxChime = await trimSfx(reqFile(path.join(cacheDir, 'sfx_chime.mp3')), 'sfx_chime.wav', 0.0, 1.6, 0.82);
  const sfxWhooshDeep = await trimSfx(reqFile(path.join(sharedDir, 'sfx_whoosh_deep.mp3')), 'sfx_whoosh_deep.wav', 0.2, 1.25, 0.92);
  const sfxWhooshFast = await trimSfx(reqFile(path.join(sharedDir, 'sfx_whoosh_fast.mp3')), 'sfx_whoosh_fast.wav', 0.45, 0.85, 0.88);
  const sfxImpact = await trimSfx(reqFile(path.join(sharedDir, 'sfx_impact_big.mp3')), 'sfx_impact.wav', 1.1, 1.8, 0.95);
  const sfxSlide = await trimSfx(reqFile(path.join(sharedDir, 'sfx_tech_slide.mp3')), 'sfx_slide.wav', 0.0, 1.25, 1.10);
  const sfxSelect = await trimSfx(reqFile(path.join(sharedDir, 'sfx_tech_select.mp3')), 'sfx_select.wav', 0.0, 0.55, 1.05);

  return {
    mus188: reqFile(path.join(cacheDir, 'mus_zem_188.mp3')),
    mus565: reqFile(path.join(cacheDir, 'mus_zem_565.mp3')),
    mus615: reqFile(path.join(cacheDir, 'mus_zem_615.mp3')),
    sfxBoom,
    sfxRiser,
    sfxPulse,
    sfxChime,
    sfxWhooshDeep,
    sfxWhooshFast,
    sfxImpact,
    sfxSlide,
    sfxSelect,
    videos: {
      vid_lab_1: reqFile(path.join(cacheDir, 'vid_lab_1.mp4')),
      vid_lab_2: reqFile(path.join(cacheDir, 'vid_lab_2.mp4')),
      vid_lab_3: reqFile(path.join(cacheDir, 'vid_lab_3.mp4')),
      vid_sci_1: reqFile(path.join(cacheDir, 'vid_sci_1.mp4')),
      vid_sci_2: reqFile(path.join(cacheDir, 'vid_sci_2.mp4')),
      vid_space_1: reqFile(path.join(cacheDir, 'vid_space_1.mp4')),
      vid_space_2: reqFile(path.join(cacheDir, 'vid_space_2.mp4')),
      vid_gold_1: reqFile(path.join(cacheDir, 'vid_gold_1.mp4')),
      vid_gold_2: reqFile(path.join(cacheDir, 'vid_gold_2.mp4')),
      vid_diamond_1: reqFile(path.join(cacheDir, 'vid_diamond_1.mp4')),
      vid_rocket_1: reqFile(path.join(cacheDir, 'vid_rocket_1.mp4')),
      vid_rocket_2: reqFile(path.join(cacheDir, 'vid_rocket_2.mp4')),
      vid_boom_1: reqFile(path.join(cacheDir, 'vid_boom_1.mp4')),
      vid_boom_2: reqFile(path.join(cacheDir, 'vid_boom_2.mp4')),
      vid_earth_2: reqFile(path.join(cacheDir, 'vid_earth_2.mp4')),
    },
    plates: {
      trap_hero,
      cern_tunnel,
      gold_vault,
      annihilation,
      starship,
    },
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

async function buildZemTvDocumentaryMusicBed(params: {
  mus188: string;
  mus565: string;
  mus615: string;
  totalSec: number;
  outWav: string;
}): Promise<void> {
  const seg1End = params.totalSec * 0.34;
  const seg2End = params.totalSec * 0.68;
  const xfade = 3.0;
  const d1 = seg1End + xfade;
  const d2 = seg2End - seg1End + xfade;
  const d3 = Math.max(20, params.totalSec - seg2End + xfade + 1.0);
  const fadeOutSt = Math.max(2, params.totalSec - 2.4).toFixed(2);

  const filter = [
    `[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,atrim=0:${d1.toFixed(2)},asetpts=PTS-STARTPTS,volume=1.18,equalizer=f=1950:width_type=h:width=1500:g=-4.5[m1]`,
    `[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,atrim=0:${d2.toFixed(2)},asetpts=PTS-STARTPTS,volume=0.82,equalizer=f=1950:width_type=h:width=1500:g=-4.5[m2]`,
    `[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,atrim=0:${d3.toFixed(2)},asetpts=PTS-STARTPTS,volume=0.84,equalizer=f=1950:width_type=h:width=1500:g=-4.5[m3]`,
    `[m1][m2]acrossfade=d=${xfade.toFixed(1)}:c1=tri:c2=tri[m12]`,
    `[m12][m3]acrossfade=d=${xfade.toFixed(1)}:c1=tri:c2=tri,atrim=0:${(params.totalSec + 0.5).toFixed(2)},afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutSt}:d=2.4[outa]`,
  ].join(';');

  await runCmd(
    'ffmpeg',
    [
      '-y',
      '-threads',
      '2',
      '-stream_loop',
      '-1',
      '-i',
      params.mus188,
      '-stream_loop',
      '-1',
      '-i',
      params.mus615,
      '-stream_loop',
      '-1',
      '-i',
      params.mus565,
      '-filter_complex',
      filter,
      '-map',
      '[outa]',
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

async function renderOverlaysAndThumbnail(params: {
  workDir: string;
  thumbOutPath: string;
  trapImgPath: string;
  goldVaultImgPath: string;
}): Promise<{ watermarkPng: string; overlays: Record<string, string> }> {
  const overlaysDir = path.join(params.workDir, 'overlays');
  await fs.mkdir(overlaysDir, { recursive: true });

  const watermarkPng = path.join(overlaysDir, 'watermark.png');
  const overlayIds = [
    'gfx_hook_price',
    'gfx_mirror_atom',
    'gfx_cern_lhc',
    'gfx_emc2_power',
    'gfx_1gram_blast',
    'gfx_mars_pet',
    'gfx_question_cta',
  ] as const;

  const trapB64 = (await fs.readFile(params.trapImgPath)).toString('base64');
  const goldB64 = (await fs.readFile(params.goldVaultImgPath)).toString('base64');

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

  const overlays: Record<string, string> = {};

  try {
    const context = await browser.newContext({
      viewport: { width: W, height: H },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent;width:${W}px;height:${H}px;font-family:'DejaVu Sans',system-ui,sans-serif;">
      <div style="position:absolute;top:26px;right:34px;display:flex;align-items:center;gap:10px;padding:8px 16px;border-radius:8px;background:rgba(9,13,22,0.52);border:1px solid rgba(56,189,248,0.45);box-shadow:0 6px 24px rgba(0,0,0,0.4);">
        <span style="width:9px;height:9px;border-radius:50%;background:#ef4444;display:inline-block;"></span>
        <span style="color:#f8fafc;font-size:17px;font-weight:800;letter-spacing:1.4px;">MR MEER OFFICIAL</span>
      </div>
    </body></html>`);
    await page.screenshot({ path: watermarkPng, omitBackground: true });

    const graphicHtmlMap: Record<(typeof overlayIds)[number], string> = {
      gfx_hook_price: `
        <div style="position:absolute;right:56px;top:145px;width:590px;padding:26px 28px;border-radius:14px;background:rgba(7,11,20,0.86);border:1.5px solid rgba(56,189,248,0.55);box-shadow:0 24px 60px rgba(0,0,0,0.65);">
          <div style="font-size:14px;font-weight:800;letter-spacing:2px;color:#38bdf8;margin-bottom:8px;">PRICE PER 1 GRAM · REAL DATA</div>
          <div style="font-size:28px;font-weight:900;color:#ffffff;margin-bottom:18px;">DUNYA KA SABSE MEHNGA MAADDA</div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div>
              <div style="display:flex;justify-content:space-between;font-size:16px;color:#e2e8f0;font-weight:700;margin-bottom:5px;"><span>24K Gold (Sona)</span><span style="color:#facc15;">~$85 / g</span></div>
              <div style="height:10px;border-radius:6px;background:rgba(255,255,255,0.12);overflow:hidden;"><div style="width:4%;height:100%;background:#facc15;"></div></div>
            </div>
            <div>
              <div style="display:flex;justify-content:space-between;font-size:16px;color:#e2e8f0;font-weight:700;margin-bottom:5px;"><span>Flawless Diamond (Heera)</span><span style="color:#93c5fd;">~$55,000 / g</span></div>
              <div style="height:10px;border-radius:6px;background:rgba(255,255,255,0.12);overflow:hidden;"><div style="width:9%;height:100%;background:#60a5fa;"></div></div>
            </div>
            <div>
              <div style="display:flex;justify-content:space-between;font-size:16px;color:#e2e8f0;font-weight:700;margin-bottom:5px;"><span>Californium-252</span><span style="color:#fb923c;">$27,000,000 / g</span></div>
              <div style="height:10px;border-radius:6px;background:rgba(255,255,255,0.12);overflow:hidden;"><div style="width:22%;height:100%;background:#fb923c;"></div></div>
            </div>
            <div style="margin-top:4px;padding:12px 14px;border-radius:10px;background:linear-gradient(90deg,rgba(14,165,233,0.22),rgba(139,92,246,0.25));border:1px solid #38bdf8;">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:18px;color:#ffffff;font-weight:900;margin-bottom:7px;"><span>ANTIMATTER</span><span style="color:#facc15;font-size:21px;">$62.5 TRILLION / g</span></div>
              <div style="height:12px;border-radius:6px;background:rgba(255,255,255,0.15);overflow:hidden;"><div style="width:100%;height:100%;background:linear-gradient(90deg,#38bdf8,#a855f7,#facc15);"></div></div>
            </div>
          </div>
        </div>`,
      gfx_mirror_atom: `
        <div style="position:absolute;left:50%;top:120px;transform:translateX(-50%);width:960px;padding:24px 32px;border-radius:14px;background:rgba(7,11,20,0.84);border:1.5px solid rgba(168,85,247,0.6);box-shadow:0 24px 60px rgba(0,0,0,0.65);">
          <div style="text-align:center;font-size:14px;font-weight:800;letter-spacing:2.4px;color:#c084fc;">1928 PAUL DIRAC · 1932 CARL ANDERSON DISCOVERY</div>
          <div style="text-align:center;font-size:28px;font-weight:900;color:#ffffff;margin:6px 0 18px;">MATTER vs ANTIMATTER (ULTA HUM-SHAKAL)</div>
          <div style="display:grid;grid-template-columns:1fr 90px 1fr;align-items:center;gap:14px;">
            <div style="padding:16px 20px;border-radius:12px;background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.5);">
              <div style="font-size:20px;font-weight:900;color:#38bdf8;margin-bottom:8px;">NORMAL MATTER</div>
              <div style="font-size:16px;color:#e2e8f0;line-height:1.55;">Nucleus: <b style="color:#fb7185;">Proton (+)</b><br/>Orbit: <b style="color:#38bdf8;">Electron (-)</b></div>
            </div>
            <div style="text-align:center;font-size:32px;font-weight:900;color:#facc15;">⇄</div>
            <div style="padding:16px 20px;border-radius:12px;background:rgba(15,23,42,0.85);border:1px solid rgba(192,132,252,0.55);">
              <div style="font-size:20px;font-weight:900;color:#c084fc;margin-bottom:8px;">ANTIMATTER</div>
              <div style="font-size:16px;color:#e2e8f0;line-height:1.55;">Nucleus: <b style="color:#38bdf8;">Antiproton (-)</b><br/>Orbit: <b style="color:#facc15;">Positron (+)</b></div>
            </div>
          </div>
        </div>`,
      gfx_cern_lhc: `
        <div style="position:absolute;left:56px;top:135px;width:540px;padding:24px 26px;border-radius:14px;background:rgba(7,11,20,0.86);border:1.5px solid rgba(56,189,248,0.6);box-shadow:0 24px 60px rgba(0,0,0,0.65);">
          <div style="font-size:14px;font-weight:800;letter-spacing:2px;color:#38bdf8;margin-bottom:6px;">CERN · GENEVA (SWITZERLAND)</div>
          <div style="font-size:27px;font-weight:900;color:#ffffff;margin-bottom:14px;">27 KM UNDERGROUND ACCELERATOR</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div style="padding:12px 14px;border-radius:10px;background:rgba(15,23,42,0.9);border:1px solid rgba(255,255,255,0.12);">
              <div style="font-size:13px;color:#94a3b8;font-weight:700;">BEAM SPEED</div>
              <div style="font-size:22px;color:#38bdf8;font-weight:900;margin-top:3px;">99.999999% c</div>
            </div>
            <div style="padding:12px 14px;border-radius:10px;background:rgba(15,23,42,0.9);border:1px solid rgba(255,255,255,0.12);">
              <div style="font-size:13px;color:#94a3b8;font-weight:700;">MAGNET TEMP</div>
              <div style="font-size:22px;color:#a78bfa;font-weight:900;margin-top:3px;">-271.3 °C</div>
            </div>
            <div style="grid-column:span 2;padding:12px 14px;border-radius:10px;background:rgba(220,38,38,0.16);border:1px solid rgba(248,113,113,0.5);">
              <div style="font-size:13px;color:#fecaca;font-weight:700;">TOTAL HUMAN PRODUCTION IN HISTORY</div>
              <div style="font-size:22px;color:#facc15;font-weight:900;margin-top:3px;">&lt; 20 Nanograms (1g = Hazaron Saal!)</div>
            </div>
          </div>
        </div>`,
      gfx_emc2_power: `
        <div style="position:absolute;right:56px;top:145px;width:590px;padding:26px 28px;border-radius:14px;background:rgba(7,11,20,0.87);border:1.5px solid rgba(250,204,21,0.65);box-shadow:0 24px 60px rgba(0,0,0,0.65);">
          <div style="font-size:14px;font-weight:800;letter-spacing:2px;color:#facc15;margin-bottom:6px;">E = mc² · MASS-TO-ENERGY EFFICIENCY</div>
          <div style="font-size:28px;font-weight:900;color:#ffffff;margin-bottom:16px;">100% ANNIHILATION POWER</div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div>
              <div style="display:flex;justify-content:space-between;font-size:16px;color:#e2e8f0;font-weight:700;margin-bottom:5px;"><span>Coal / Petrol Combustion</span><span>0.0000001%</span></div>
              <div style="height:10px;border-radius:6px;background:rgba(255,255,255,0.12);"><div style="width:1.5%;height:100%;background:#94a3b8;border-radius:6px;"></div></div>
            </div>
            <div>
              <div style="display:flex;justify-content:space-between;font-size:16px;color:#e2e8f0;font-weight:700;margin-bottom:5px;"><span>Nuclear Atom Bomb (Fission)</span><span style="color:#fb923c;">~0.1% – 0.7%</span></div>
              <div style="height:10px;border-radius:6px;background:rgba(255,255,255,0.12);"><div style="width:5%;height:100%;background:#fb923c;border-radius:6px;"></div></div>
            </div>
            <div style="padding:12px 14px;border-radius:10px;background:linear-gradient(90deg,rgba(245,158,11,0.22),rgba(239,68,68,0.24));border:1px solid #facc15;">
              <div style="display:flex;justify-content:space-between;font-size:18px;color:#ffffff;font-weight:900;margin-bottom:6px;"><span>MATTER + ANTIMATTER</span><span style="color:#facc15;">100% PURE ENERGY!</span></div>
              <div style="height:12px;border-radius:6px;background:rgba(255,255,255,0.15);"><div style="width:100%;height:100%;background:linear-gradient(90deg,#facc15,#ef4444);border-radius:6px;"></div></div>
            </div>
          </div>
        </div>`,
      gfx_1gram_blast: `
        <div style="position:absolute;left:50%;top:135px;transform:translateX(-50%);width:860px;padding:26px 34px;border-radius:14px;background:rgba(10,12,20,0.88);border:2px solid #ef4444;box-shadow:0 24px 60px rgba(0,0,0,0.72);text-align:center;">
          <div style="font-size:15px;font-weight:800;letter-spacing:2.4px;color:#fca5a5;">0.5g ANTIMATTER + 0.5g MATTER = 1 GRAM TOTAL</div>
          <div style="font-size:48px;font-weight:900;color:#facc15;margin:10px 0 6px;">~43 KILOTONS TNT ENERGY</div>
          <div style="font-size:23px;font-weight:800;color:#ffffff;">≈ 2× HIROSHIMA NUCLEAR SCALE IN ONE SMALL CAPSULE</div>
        </div>`,
      gfx_mars_pet: `
        <div style="position:absolute;left:56px;top:140px;width:620px;padding:24px 26px;border-radius:14px;background:rgba(7,11,20,0.86);border:1.5px solid rgba(52,211,153,0.6);box-shadow:0 24px 60px rgba(0,0,0,0.65);">
          <div style="font-size:14px;font-weight:800;letter-spacing:2px;color:#34d399;margin-bottom:6px;">REAL APPLICATIONS · TODAY &amp; FUTURE</div>
          <div style="font-size:26px;font-weight:900;color:#ffffff;margin-bottom:16px;">HOSPITALS &amp; NASA DEEP SPACE</div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div style="padding:14px 16px;border-radius:10px;background:rgba(15,23,42,0.9);border-left:4px solid #38bdf8;">
              <div style="font-size:18px;font-weight:900;color:#38bdf8;">HOSPITALS TODAY: PET SCAN</div>
              <div style="font-size:15px;color:#e2e8f0;margin-top:4px;">Safe positrons detect early cancer &amp; brain tumors accurately.</div>
            </div>
            <div style="padding:14px 16px;border-radius:10px;background:rgba(15,23,42,0.9);border-left:4px solid #facc15;">
              <div style="font-size:18px;font-weight:900;color:#facc15;">MARS TRAVEL REVOLUTION</div>
              <div style="font-size:15px;color:#e2e8f0;margin-top:4px;">Chemical Rocket: <b>7–9 Months</b> → Antimatter Engine: <b style="color:#34d399;">~35–40 Days!</b></div>
            </div>
          </div>
        </div>`,
      gfx_question_cta: `
        <div style="position:absolute;left:50%;top:115px;transform:translateX(-50%);width:1040px;padding:28px 36px;border-radius:16px;background:rgba(7,11,20,0.88);border:2px solid #facc15;box-shadow:0 24px 60px rgba(0,0,0,0.72);text-align:center;">
          <div style="font-size:15px;font-weight:800;letter-spacing:2.4px;color:#38bdf8;">AAJ KA SAWAL · COMMENTS MEIN BATAYEIN</div>
          <div style="font-size:32px;font-weight:900;color:#ffffff;margin:10px 0 18px;line-height:1.3;">1 MILLIGRAM ANTIMATTER MIL JAYE TOH KYA KARENGE?<br/><span style="color:#facc15;">CLEAN ENERGY YA HATHIYAR?</span></div>
          <div style="display:inline-flex;align-items:center;gap:14px;padding:12px 30px;border-radius:10px;background:#dc2626;color:#ffffff;font-size:21px;font-weight:900;letter-spacing:1px;">
            LIKE · SHARE · SUBSCRIBE MR MEER OFFICIAL
          </div>
        </div>`,
    };

    for (const id of overlayIds) {
      const outPng = path.join(overlaysDir, `${id}.png`);
      await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent;width:${W}px;height:${H}px;font-family:'DejaVu Sans',system-ui,sans-serif;">
        ${graphicHtmlMap[id]}
      </body></html>`);
      await page.screenshot({ path: outPng, omitBackground: true });
      overlays[id] = outPng;
    }

    await page.setContent(`<!doctype html><html><body style="margin:0;width:${W}px;height:${H}px;background:#04060c;font-family:'DejaVu Sans',system-ui,sans-serif;overflow:hidden;position:relative;">
      <div style="position:absolute;inset:0;display:grid;grid-template-columns:1fr 1fr;">
        <div style="position:relative;overflow:hidden;">
          <img src="data:image/jpeg;base64,${goldB64}" style="width:100%;height:100%;object-fit:cover;filter:contrast(1.16) saturate(1.22);"/>
          <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,0.25),rgba(0,0,0,0.65));"></div>
        </div>
        <div style="position:relative;overflow:hidden;">
          <img src="data:image/jpeg;base64,${trapB64}" style="width:100%;height:100%;object-fit:cover;filter:contrast(1.22) saturate(1.3);"/>
          <div style="position:absolute;inset:0;background:linear-gradient(270deg,rgba(0,0,0,0.12),rgba(0,0,0,0.62));"></div>
        </div>
      </div>
      <div style="position:absolute;left:50%;top:0;bottom:0;width:8px;transform:translateX(-50%);background:linear-gradient(180deg,#facc15,#ef4444,#38bdf8);box-shadow:0 0 36px #facc15;"></div>
      <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(3,6,14,0.82) 0%,rgba(3,6,14,0.12) 34%,rgba(3,6,14,0.18) 65%,rgba(3,6,14,0.9) 100%);"></div>

      <div style="position:absolute;top:40px;left:0;right:0;text-align:center;">
        <div style="display:inline-block;padding:10px 28px;border-radius:10px;background:#dc2626;color:#ffffff;font-size:32px;font-weight:900;letter-spacing:1.6px;box-shadow:0 10px 30px rgba(0,0,0,0.7);border:2px solid #facc15;">
          SONA &amp; HEERA SAB BEKAR?!
        </div>
        <div style="font-size:108px;font-weight:900;color:#ffffff;letter-spacing:-1px;margin-top:10px;text-shadow:0 8px 28px #000,0 0 40px rgba(56,189,248,0.65);">
          1 GRAM = <span style="color:#facc15;">$62.5 TRILLION</span>
        </div>
      </div>

      <div style="position:absolute;bottom:48px;left:64px;right:64px;display:flex;justify-content:space-between;align-items:flex-end;">
        <div style="padding:16px 28px;border-radius:12px;background:rgba(6,10,19,0.9);border:2px solid #38bdf8;box-shadow:0 14px 40px rgba(0,0,0,0.8);">
          <div style="font-size:22px;font-weight:800;color:#38bdf8;letter-spacing:1.5px;">MR MEER OFFICIAL · DOCUMENTARY</div>
          <div style="font-size:42px;font-weight:900;color:#ffffff;margin-top:4px;">ANTIMATTER KA ASAL RAAZ!</div>
        </div>
        <div style="padding:18px 30px;border-radius:12px;background:#facc15;color:#05070d;font-size:34px;font-weight:900;box-shadow:0 14px 40px rgba(0,0,0,0.8);border:3px solid #ffffff;">
          2× HIROSHIMA POWER ⚛️
        </div>
      </div>
    </body></html>`);
    await page.screenshot({ path: params.thumbOutPath, type: 'jpeg', quality: 92 });
  } finally {
    await browser.close().catch(() => {});
  }

  return { watermarkPng, overlays };
}

/**
 * Composites watermark + optional kinetic data graphic + word-by-word Roman Urdu captions
 * directly onto each short ~18-22s cut clip with exact frame counts (-frames:v),
 * enabling a 2-second lossless -c:v copy concat across the full 8-9 minute video!
 */
async function buildCompositedCutClip(params: {
  beat: BeatSpec;
  beatIdx: number;
  exactFrames: number;
  voiceDurSec: number;
  assets: AntimatterAssets;
  watermarkPng: string;
  overlayPng?: string;
  assPath: string;
  outMp4: string;
}): Promise<void> {
  const { beat, beatIdx, exactFrames, voiceDurSec, assets, watermarkPng, overlayPng, assPath, outMp4 } = params;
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
  let baseFilter = '';

  if (beat.visualType === 'plate') {
    const imgPath = assets.plates[beat.visualKey];
    const dir = beatIdx % 2 === 0 ? 1 : -1;
    const zoomExpr =
      dir > 0
        ? `min(1.0+0.12*on/${exactFrames},1.13)`
        : `max(1.13-0.12*on/${exactFrames},1.0)`;
    ffArgs.push('-loop', '1', '-i', imgPath);
    baseFilter = `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},zoompan=z='${zoomExpr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${exactFrames}:s=${W}x${H}:fps=${FPS},eq=contrast=1.08:saturation=1.10[vbase]`;
  } else {
    const vidPath = assets.videos[beat.visualKey];
    const st = beat.clipStartSec ?? 0.5;
    const grade = beat.grade ?? ',eq=contrast=1.08:saturation=1.08:brightness=-0.02';
    ffArgs.push('-stream_loop', '-1', '-ss', st.toFixed(2), '-i', vidPath);
    baseFilter = `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${FPS}${grade}[vbase]`;
  }

  ffArgs.push('-i', watermarkPng);
  const fc: string[] = [baseFilter, `[vbase][1:v]overlay=0:0[vwm]`];
  let cur = '[vwm]';

  if (overlayPng) {
    ffArgs.push('-i', overlayPng);
    const ovStart = 0.35;
    const ovEnd = Math.max(1.5, exactDurSec - 0.25);
    fc.push(`${cur}[2:v]overlay=0:0:enable='between(t,${ovStart.toFixed(2)},${ovEnd.toFixed(2)})'[vov]`);
    cur = '[vov]';
  }

  fc.push(`${cur}ass='${escapedAss}',format=yuv420p[vout]`);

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
    'faster',
    '-crf',
    '26',
    '-maxrate',
    '560k',
    '-bufsize',
    '1120k',
    '-video_track_timescale',
    '24000',
    outMp4
  );

  await runCmd('ffmpeg', ffArgs, 180000);
}

export async function produceAntimatterLandscape(params: {
  job: ProductionJob;
  outputDir: string;
  workDir: string;
  updateJob: (progress: number, stage: string, message?: string) => void;
}): Promise<{ videoUrl: string; thumbnailUrl: string; downloadName: string; probe: ProductionJob['probe'] }> {
  const { job, outputDir, updateJob } = params;
  // Isolate heavy FFmpeg intermediate cuts inside /tmp so workspace FUSE watcher never stalls
  const workDir = `/tmp/mrmeer_antimatter_${job.id}`;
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
      targetDurationLabel: '8–9 minutes',
      routeEndpoint: '/api/render-antimatter-landscape',
      status,
      progress,
      stage,
      completedSteps: [...completedSteps],
      nextStep,
      beatCount: DOCUMENTARY_BEATS.length,
      completedBeats: [...completedBeats],
      workDir,
      seoPack: ANTIMATTER_SEO_PACK,
      ...extra,
      updatedAt: new Date().toISOString(),
    });
  };

  await pushCheckpoint('running', 5, 'Preparing Assets', 'Verify real HD science/CERN/space clips, ZemTV music & cinema plates');
  updateJob(5, 'Preparing Assets', 'Loading 15 real HD science/gold/space/explosion clips, 5 16:9 plates & ZemTV documentary scores...');
  const assets = await prepareAntimatterAssets(workDir);
  completedSteps.push('assets_verified');

  // 1. Synthesize / load cached deep baritone Charon Voice Beats sequentially
  updateJob(10, 'Documentary Voice', `Synthesizing ${DOCUMENTARY_BEATS.length} deep baritone ${MR_MEER_LOCKED_SPEC.voiceName} male voiceover beats...`);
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
    const isFallback = buf.subarray(0, 128).toString('latin1').includes('LIST');
    if (isFallback) {
      updateJob(12 + Math.round(((idx + 1) / DOCUMENTARY_BEATS.length) * 20), 'Documentary Voice', `WARNING: Beat ${idx + 1} used fallback synth`);
    }
    await fs.writeFile(rawPath, buf);
    const dur = (await probeMedia(rawPath)).durationSec;
    rawWavs[idx] = rawPath;
    rawDurs[idx] = dur;
    completedBeats.push(idx);

    const pct = 12 + Math.round(((idx + 1) / DOCUMENTARY_BEATS.length) * 20);
    if ((idx + 1) % 3 === 0 || idx === DOCUMENTARY_BEATS.length - 1) {
      await pushCheckpoint(
        'running',
        pct,
        'Documentary Voice',
        `Deep male voice beats ${idx + 1}/${DOCUMENTARY_BEATS.length} ready`
      );
      updateJob(pct, 'Documentary Voice', `Deep male voice beats ${idx + 1}/${DOCUMENTARY_BEATS.length} ready`);
    }
    if (idx + 1 < DOCUMENTARY_BEATS.length && Date.now() - t0 > 900) {
      await new Promise((r) => setTimeout(r, 2200));
    }
  }
  completedSteps.push('voice_beats_ready');

  // Frame-exact calibration strictly inside 486s - 528s (8m 06s - 8m 48s)
  const rawSum = rawDurs.reduce((a, b) => a + b, 0);
  const chapterPauseSec = 0.70;
  const beatPauseSec = 0.30;

  let estimatedGaps = 0;
  for (let i = 1; i < DOCUMENTARY_BEATS.length; i++) {
    const isNewChapter = DOCUMENTARY_BEATS[i].chapter !== DOCUMENTARY_BEATS[i - 1].chapter;
    estimatedGaps += isNewChapter ? chapterPauseSec : beatPauseSec;
  }
  estimatedGaps += 1.2;

  const minTargetVoice = 486 - estimatedGaps;
  const maxTargetVoice = 526 - estimatedGaps;
  let tempo = 1.0;
  if (rawSum > maxTargetVoice) {
    tempo = Math.min(1.24, rawSum / maxTargetVoice);
  } else if (rawSum < minTargetVoice) {
    tempo = Math.max(0.92, rawSum / minTargetVoice);
  }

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
    const desiredSegDur = dur + (isLast ? 1.25 : isChapterTurn ? chapterPauseSec : beatPauseSec);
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
  const endThumbDur = thumbFrames / FPS;
  const totalDurSec = contentDurSec + endThumbDur;

  updateJob(36, 'ZemTV Audio Mix', `Mastering ${totalDurSec.toFixed(1)}s (${(totalDurSec / 60).toFixed(2)} min) ZemTV mystery score + Foley + Deep ${MR_MEER_LOCKED_SPEC.voiceName} male voice...`);

  const voiceInputs = timings.map((t, idx) => ({
    path: normWavs[idx],
    startSec: t.startSec,
    gain: 1.65,
  }));

  const sfxPathMap: Record<NonNullable<BeatSpec['sfxOnStart']>, string> = {
    riser: assets.sfxRiser,
    boom: assets.sfxBoom,
    pulse: assets.sfxPulse,
    chime: assets.sfxChime,
    whoosh_deep: assets.sfxWhooshDeep,
    whoosh_fast: assets.sfxWhooshFast,
    impact: assets.sfxImpact,
    slide: assets.sfxSlide,
    select: assets.sfxSelect,
  };

  const sfxInputs: Array<{ path: string; startSec: number; gain: number }> = [];
  timings.forEach((t) => {
    if (t.beat.sfxOnStart) {
      sfxInputs.push({
        path: sfxPathMap[t.beat.sfxOnStart],
        startSec: Math.max(0, t.startSec - 0.16),
        gain: 0.72,
      });
    }
  });
  sfxInputs.push({
    path: assets.sfxSelect,
    startSec: Math.max(0, timings[timings.length - 1].startSec + 1.2),
    gain: 0.85,
  });

  const voiceTrackWav = path.join(workDir, 'voice_track.wav');
  const sfxTrackWav = path.join(workDir, 'sfx_track.wav');
  const musicWav = path.join(workDir, 'zemtv_music.wav');
  const mixedAudioWav = path.join(workDir, 'final_mixed_audio.wav');

  await assembleStereoPcmTrack(voiceInputs, totalDurSec, voiceTrackWav);
  await assembleStereoPcmTrack(sfxInputs, totalDurSec, sfxTrackWav);
  await buildZemTvDocumentaryMusicBed({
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

  // 2. Render transparent 1920x1080 graphics overlays + 1920x1080 Landscape Thumbnail
  const safeSlug = `mr-meer-official-landscape-${job.id}`;
  const finalFilename = `${safeSlug}.mp4`;
  const thumbFilename = `${safeSlug}-thumb.jpg`;
  const finalOutPath = path.join(outputDir, finalFilename);
  const thumbOutPath = path.join(outputDir, thumbFilename);

  updateJob(44, 'Graphics & Thumbnail', 'Rendering crisp kinetic data infographics & 1920x1080 High-CTR Thumbnail...');
  const { watermarkPng, overlays } = await renderOverlaysAndThumbnail({
    workDir,
    thumbOutPath,
    trapImgPath: assets.plates.trap_hero,
    goldVaultImgPath: assets.plates.gold_vault,
  });
  completedSteps.push('graphics_and_thumbnail_ready');
  await pushCheckpoint('running', 46, 'Compositing Clips', 'Encode 25 frame-locked 1080p clips with captions & data graphics');

  // 3. Encode all 25 frame-exact composited cuts sequentially (fast, low RAM, zero stalls!)
  updateJob(48, 'Compositing Clips', 'Compositing 25 frame-locked 1080p documentary cuts (HD video + captions + kinetic graphics)...');
  const cutsDir = path.join(workDir, 'cuts');
  await fs.mkdir(cutsDir, { recursive: true });
  const cutFiles = new Array<string>(timings.length);

  for (let idx = 0; idx < timings.length; idx++) {
    const beat = timings[idx].beat;
    const outMp4 = path.join(cutsDir, `cut_${String(idx).padStart(2, '0')}.mp4`);
    const assPath = path.join(cutsDir, `cut_${String(idx).padStart(2, '0')}.ass`);
    await buildCompositedCutClip({
      beat,
      beatIdx: idx,
      exactFrames: cutExactFrames[idx],
      voiceDurSec: beatVoiceDurs[idx],
      assets,
      watermarkPng,
      overlayPng: beat.overlayKey ? overlays[beat.overlayKey] : undefined,
      assPath,
      outMp4,
    });
    cutFiles[idx] = outMp4;

    if ((idx + 1) % 3 === 0 || idx === timings.length - 1) {
      const pct = 48 + Math.round(((idx + 1) / timings.length) * 46);
      updateJob(pct, 'Compositing Clips', `Composited ${idx + 1}/${timings.length} 1080p cuts`);
      await pushCheckpoint('running', pct, 'Compositing Clips', `Composited ${idx + 1}/${timings.length} 1080p cuts`);
    }
  }

  // Append exact 3-frame (0.125s) thumbnail clip as final cut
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

  // 4. Instant lossless video concat (-c:v copy) + AAC audio mux (<3 seconds!)
  updateJob(96, 'Final Mux', `Muxing lossless concatenated 1080p H.264 stream with mastered ZemTV + ${MR_MEER_LOCKED_SPEC.voiceName} deep male AAC audio...`);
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
    `Rendered ${probe.durationSec.toFixed(1)}s (${(probe.durationSec / 60).toFixed(2)}m) 1920x1080 H.264 + AAC Landscape Documentary (ZemTV BGM + ${MR_MEER_LOCKED_SPEC.voiceName} Deep Male Voice + Clean Captions + Kinetic Data Graphics + 16:9 Thumbnail).`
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
