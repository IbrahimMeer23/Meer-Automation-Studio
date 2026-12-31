import { saveProjectCheckpoint, type YouTubeSeoPack } from './checkpointStore.ts';
import {
  getMayankCameraDriverScript,
  produceMayankTactileShort,
  type MayankHtmlHelpers,
  type MayankSceneBeat,
} from './mayankShortsEngine.ts';
import type { ProbeResult, ProductionJob } from './types.ts';

export const BMW_M5_SHORT_SEO_PACK: YouTubeSeoPack = {
  titles: [
    '8 Ghante NONSTOP Drift & F1 V10?! 🤯 BMW M5 Ke 3 Insane Facts! #Shorts #MrMeerOfficial',
    'Chalti Gaadi Mein Fighter Jet Tarah Refuel?! BMW M5 Guinness Record! #Shorts',
    '507 HP F1 V10 vs 727 HP Hybrid G90 — Aapko Kaunsi BMW M5 Pasand Hai? #Shorts #BMW',
  ],
  description:
    'Ek 4-door family sedan jo supercars ko bhi peeche chhod de — BMW M5! 🚗💨\n\nIs fact Short mein dekhiye:\n1️⃣ 2017 mein BMW F90 M5 ne poore 8 ghante aur 374.2 km (232.5 miles) nonstop drift karke Guinness World Record banaya — wo bhi doosri drifting M5 se fighter jet style mid-drift refuel ke sath!\n2️⃣ E60 M5 mein Formula 1 inspired 5.0L V10 (507 HP, 8,250 RPM) tha!\n3️⃣ Nayi G90 M5 Plug-in Hybrid 727 HP aur 2,435 kg ki monster ban chuki hai!\n\n👇 COMMENT MEIN BATAYEIN: Aapko E60 V10 ki awaaz pasand hai ya nayi 727 HP wali G90?\n🔔 Aisi hi mind-blowing Shorts ke liye MR MEER OFFICIAL ko SUBSCRIBE karein!\n\n#BMWM5 #Shorts #MrMeerOfficial #CarFactsUrdu #GuinnessWorldRecord #V10 #G90M5 #AutomotiveFacts',
  tags: 'bmw m5 facts urdu, mr meer official, bmw m5 guinness world record 8 hour drift, bmw m5 e60 v10 8250 rpm, bmw g90 m5 727 hp, mid drift refueling bmw m5, car facts shorts roman urdu, youtube shorts pakistan india, bmw m5 comparison',
  hashtags: ['#BMWM5', '#Shorts', '#MrMeerOfficial', '#CarFacts', '#YouTubeShorts'],
  pinnedComment:
    '🔥 SAWAAAL AAPKE LIYE: Agar aapko ek choose karni ho toh kaunsi lenge — 8,250 RPM cheekhne wali E60 F1 V10 ya 727 HP wali nayi G90 Hybrid? Comment mein zaroor batayein aur Mr Meer Official ko SUBSCRIBE karein! 👇🚗',
};

const BMW_M5_BEATS: MayankSceneBeat[] = [
  {
    id: 'm5_01_pain_hook',
    phase: 'pain',
    spokenText: 'Ek 4-door family sedan… jo supercars ko bhi peeche chhod de? Yeh hai BMW M5!',
    captionLine: '4-DOOR FAMILY SEDAN JO SUPERCARS KO PEECHE CHHOD DE?!',
    plateFile: 'teal_cloth_top.jpg',
    cameraMove: 'push',
    titleLine1: '4-DOOR FAMILY SEDAN',
    titleLine2: 'SUPERCARS PEECHE?!',
    titleLine2Color: '#FFD166',
    sfxCues: [
      { sfx: 'whoosh', offsetFrac: 0.02, gain: 0.9 },
      { sfx: 'thud', offsetFrac: 0.16, gain: 0.95 },
      { sfx: 'tick', offsetFrac: 0.56, gain: 0.72 },
    ],
    renderSceneHtml: async (h: MayankHtmlHelpers) => {
      const blueTopUri = await h.loadPropUri('bmw_m5_topdown_blue.png');
      return `<!doctype html><html><head><style>
        ${h.sharedSceneCss(h.plateDataUri, 'push')}
        .skid-svg { position: absolute; left: 100px; top: 300px; width: 880px; height: 740px; pointer-events: none; }
        .car-hero {
          position: absolute; left: 210px; top: 80px; width: 660px;
          filter: drop-shadow(0 34px 28px rgba(0,0,0,0.75));
          transform-origin: center center;
        }
        .pill-card {
          position: absolute; left: 160px; right: 160px; bottom: 52px;
          background: rgba(12,17,28,0.92); border: 3px solid #FFD166; border-radius: 18px;
          padding: 18px 28px; text-align: center;
          box-shadow: 0 22px 45px rgba(0,0,0,0.65);
        }
        .pill-top { font-size: 26px; letter-spacing: 3px; color: #FFD166; }
        .pill-main { font-size: 52px; color: #FFFFFF; margin-top: 2px; }
      </style></head><body>
        <div class="world-stage">
          <div class="world-plate" id="worldPlate"></div>
          ${h.renderGlobalOverlays('4-DOOR FAMILY SEDAN', 'SUPERCARS PEECHE?!', '#FFD166', 'EK 4-DOOR SEDAN JO SUPERCARS KO PEECHE CHHOD DE!')}
          <div class="prop-stage">
            <svg class="skid-svg" viewBox="0 0 880 740" fill="none">
              <path id="skid1" d="M 160 640 Q 340 480 430 220" stroke="rgba(10,12,16,0.75)" stroke-width="34" stroke-linecap="round" stroke-dasharray="700" stroke-dashoffset="700"/>
              <path id="skid2" d="M 330 690 Q 510 530 600 270" stroke="rgba(10,12,16,0.75)" stroke-width="34" stroke-linecap="round" stroke-dasharray="700" stroke-dashoffset="700"/>
            </svg>
            <img src="${blueTopUri}" class="car-hero" id="carHero" alt="BMW M5" />
            <div class="pill-card" id="pillCard">
              <div class="pill-top">1984 – 2025 · THE ULTIMATE SLEEPER</div>
              <div class="pill-main">BMW M5 LEGACY</div>
            </div>
          </div>
        </div>
        <script>
          ${getMayankCameraDriverScript('push')}
          window.__setFrameTime = (t, dur) => {
            const p = t / Math.max(0.5, dur);
            const drop = __easeOutBack(Math.min(1, t / 0.65));
            const car = document.getElementById('carHero');
            const y = -340 * (1 - drop) + Math.sin(t * 2.8) * 6;
            const rot = -14 + Math.sin(t * 1.4) * 3.5;
            car.style.transform = 'translateY(' + y.toFixed(1) + 'px) rotate(' + rot.toFixed(2) + 'deg) scale(' + (1.18 - drop * 0.14).toFixed(3) + ')';
            const sp = __easeOutCubic(Math.min(1, Math.max(0, (t - 0.35) / 1.4)));
            document.getElementById('skid1').setAttribute('stroke-dashoffset', String((1 - sp) * 700));
            document.getElementById('skid2').setAttribute('stroke-dashoffset', String((1 - sp) * 700));
            const pc = document.getElementById('pillCard');
            const pp = __easeOutBack(Math.min(1, Math.max(0, (t - 0.9) / 0.45)));
            pc.style.opacity = String(Math.min(1, pp * 1.3));
            pc.style.transform = 'scale(' + (0.8 + pp * 0.2).toFixed(3) + ')';
          };
        </script>
      </body></html>`;
    },
  },

  {
    id: 'm5_02_poke_guinness_8hr',
    phase: 'poke',
    spokenText: '2017 mein BMW M5 ne bina ruke poore 8 ghante aur 374 kilometer lagatar drift karke Guinness World Record banaya!',
    captionLine: '2017: POORE 8 GHANTE & 374 KM LAGATAR DRIFT RECORD!',
    plateFile: 'mustard_paper.jpg',
    cameraMove: 'tilt',
    titleLine1: '8 GHANTE BINA RUKE',
    titleLine2: '374 KM NONSTOP DRIFT',
    titleLine2Color: '#FF4A64',
    sfxCues: [
      { sfx: 'paper', offsetFrac: 0.04, gain: 0.92 },
      { sfx: 'tick', offsetFrac: 0.25, gain: 0.85 },
      { sfx: 'click', offsetFrac: 0.54, gain: 0.95 },
      { sfx: 'pop', offsetFrac: 0.76, gain: 0.85 },
    ],
    renderSceneHtml: async (h: MayankHtmlHelpers) => {
      const clockUri = await h.loadPropUri('brass_clock_no_hands.png');
      return `<!doctype html><html><head><style>
        ${h.sharedSceneCss(h.plateDataUri, 'tilt')}
        .clock-wrap {
          position: absolute; left: 50%; top: 16px; width: 470px; height: 470px;
          transform: translateX(-50%);
        }
        .clock-img { width: 470px; height: 470px; display: block; filter: drop-shadow(0 24px 36px rgba(0,0,0,0.52)); }
        .clock-svg { position: absolute; inset: 0; width: 470px; height: 470px; }
        .clock-badge {
          position: absolute; right: -44px; top: 18px;
          background: #d92638; color: #fff; font-size: 38px; padding: 10px 22px;
          border-radius: 12px; border: 3px solid #fff; transform: rotate(8deg);
          box-shadow: 0 12px 24px rgba(0,0,0,0.45);
        }
        .flap-wrap { position: absolute; left: 50%; top: 530px; transform: translateX(-50%); }
        .card-wrap { position: absolute; left: 84px; right: 84px; top: 825px; transform: rotate(-1.8deg); }
      </style></head><body>
        <div class="world-stage">
          <div class="world-plate" id="worldPlate"></div>
          ${h.renderGlobalOverlays('8 GHANTE BINA RUKE', '374 KM NONSTOP DRIFT', '#FF4A64', '2017: 8 GHANTE & 374 KM LAGATAR DRIFT GUINNESS RECORD!')}
          <div class="prop-stage">
            <div class="clock-wrap" id="clockWrap">
              <img src="${clockUri}" class="clock-img" alt="Brass Clock" />
              <svg class="clock-svg" viewBox="0 0 470 470">
                <!-- 8-hour pie wedge around center (235,235), radius 155 -->
                <path id="pieWedge" d="" fill="rgba(217,38,56,0.46)" stroke="#d92638" stroke-width="5"/>
                <line id="clockHand" x1="235" y1="235" x2="235" y2="95" stroke="#111827" stroke-width="11" stroke-linecap="round"/>
                <circle cx="235" cy="235" r="14" fill="#d92638" stroke="#fff" stroke-width="4"/>
              </svg>
              <div class="clock-badge" id="hrBadge">8 HOURS!</div>
            </div>

            <div class="flap-wrap" id="flapWrap">
              <div class="split-flap-box">
                <div class="split-flap-row">
                  <div class="flap-digit" id="d1">0</div>
                  <div class="flap-digit" id="d2">0</div>
                  <div class="flap-digit" id="d3">0</div>
                  <div class="flap-unit">KM</div>
                </div>
                <div class="flap-sub">232.5 MILES CONTINUOUS DRIFT</div>
              </div>
            </div>

            <div class="card-wrap" id="srcCard">
              <div class="source-card">
                <div class="source-kicker">VERIFIED RECORD · DEC 2017</div>
                <div class="source-title">Guinness World Records: Longest Vehicle Drift (8 Hours)</div>
                <div class="source-meta">BMW F90 M5 · Driver Johan Schwartz · Performance Center SC</div>
              </div>
            </div>
          </div>
        </div>
        <script>
          ${getMayankCameraDriverScript('tilt')}
          const arcPath = (cx, cy, r, deg) => {
            if (deg <= 1) return '';
            const rad = (deg - 90) * Math.PI / 180;
            const x = cx + r * Math.cos(rad);
            const y = cy + r * Math.sin(rad);
            const large = deg > 180 ? 1 : 0;
            return 'M ' + cx + ' ' + cy + ' L ' + cx + ' ' + (cy - r) + ' A ' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x.toFixed(1) + ' ' + y.toFixed(1) + ' Z';
          };
          window.__setFrameTime = (t, dur) => {
            const cw = __easeOutBack(Math.min(1, t / 0.55));
            document.getElementById('clockWrap').style.transform = 'translateX(-50%) scale(' + (0.7 + cw * 0.3).toFixed(3) + ')';
            const sweep = __easeOutCubic(Math.min(1, Math.max(0, (t - 0.4) / 3.2)));
            const deg = sweep * 240; // 8 of 12 clock hours = 240 deg
            document.getElementById('pieWedge').setAttribute('d', arcPath(235, 235, 148, deg));
            const hr = document.getElementById('clockHand');
            hr.setAttribute('transform', 'rotate(' + deg.toFixed(1) + ' 235 235)');

            const cnt = __easeOutCubic(Math.min(1, Math.max(0, (t - 1.4) / 2.6)));
            const val = Math.round(cnt * 374);
            const s = String(val).padStart(3, '0');
            document.getElementById('d1').textContent = s[0];
            document.getElementById('d2').textContent = s[1];
            document.getElementById('d3').textContent = s[2];

            const cardP = __easeOutBack(Math.min(1, Math.max(0, (t - 2.6) / 0.55)));
            const card = document.getElementById('srcCard');
            card.style.opacity = String(Math.min(1, cardP * 1.4));
            card.style.transform = 'rotate(-1.8deg) translateY(' + ((1 - cardP) * 90).toFixed(1) + 'px)';
          };
        </script>
      </body></html>`;
    },
  },

  {
    id: 'm5_03_reason_mid_drift_refuel',
    phase: 'reason',
    spokenText: 'Par itni der gaadi chali kaise? Doosri M5 saath drift karti rahi, aur fighter jet ki tarah hawa mein refuel kiya!',
    captionLine: 'DOOSRI M5 SAATH DRIFT KARTI RAHI — MID-DRIFT REFUEL!',
    plateFile: 'walnut_desk_top.jpg',
    cameraMove: 'travel',
    titleLine1: 'PAR RUKA KYUN NAHI?',
    titleLine2: 'MID-DRIFT REFUEL?!',
    titleLine2Color: '#38BDF8',
    sfxCues: [
      { sfx: 'whoosh', offsetFrac: 0.03, gain: 0.9 },
      { sfx: 'pop', offsetFrac: 0.34, gain: 0.92 },
      { sfx: 'click', offsetFrac: 0.58, gain: 0.95 },
      { sfx: 'riser', offsetFrac: 0.72, gain: 0.8 },
    ],
    renderSceneHtml: async (h: MayankHtmlHelpers) => {
      const blueTopUri = await h.loadPropUri('bmw_m5_topdown_blue.png');
      return `<!doctype html><html><head><style>
        ${h.sharedSceneCss(h.plateDataUri, 'travel')}
        .tandem-box { position: absolute; inset: 0; }
        .car-left {
          position: absolute; left: 48px; top: 150px; width: 410px;
          filter: drop-shadow(0 28px 26px rgba(0,0,0,0.75));
        }
        .car-right {
          position: absolute; right: 48px; top: 90px; width: 410px;
          filter: drop-shadow(0 28px 26px rgba(0,0,0,0.75));
        }
        .hose-svg { position: absolute; inset: 0; width: 1080px; height: 1185px; pointer-events: none; z-index: 30; }
        .fuel-tag {
          position: absolute; left: 50%; top: 44px; transform: translateX(-50%);
          background: linear-gradient(90deg, #0284c7, #0369a1);
          border: 3px solid #38BDF8; border-radius: 16px;
          padding: 14px 34px; font-size: 38px; letter-spacing: 2px; color: #fff;
          box-shadow: 0 18px 40px rgba(2,132,199,0.5); white-space: nowrap;
        }
        .info-card {
          position: absolute; left: 86px; right: 86px; bottom: 52px;
          background: rgba(15,23,42,0.94); border: 3px solid #38BDF8; border-radius: 20px;
          padding: 24px 30px; text-align: center;
          box-shadow: 0 24px 50px rgba(0,0,0,0.68);
        }
        .info-h { font-size: 44px; color: #38BDF8; letter-spacing: 1px; }
        .info-p {
          font-family: 'MayankSerif', serif; font-weight: 700;
          font-size: 27px; color: #e2e8f0; margin-top: 6px; line-height: 1.25;
        }
      </style></head><body>
        <div class="world-stage">
          <div class="world-plate" id="worldPlate"></div>
          ${h.renderGlobalOverlays('PAR RUKA KYUN NAHI?', 'MID-DRIFT REFUEL?!', '#38BDF8', 'DOOSRI M5 SAATH DRIFT KARTI RAHI — CHALTE CHALTE REFUEL!')}
          <div class="prop-stage">
            <div class="fuel-tag" id="fuelTag">JET-STYLE TANDEM REFUELING</div>
            <img src="${blueTopUri}" class="car-left" id="carL" alt="Tanker M5" />
            <img src="${blueTopUri}" class="car-right" id="carR" alt="Record M5" />
            <svg class="hose-svg" viewBox="0 0 1080 1185" fill="none">
              <!-- Tire drift arcs behind cars -->
              <path d="M 110 890 Q 170 670 230 500" stroke="rgba(12,12,14,0.72)" stroke-width="26" stroke-linecap="round"/>
              <path d="M 650 850 Q 710 630 770 460" stroke="rgba(12,12,14,0.72)" stroke-width="26" stroke-linecap="round"/>
              <!-- Red animated fuel hose linking car windows -->
              <path id="hosePath" d="M 340 380 C 460 280, 610 470, 740 315" stroke="#FF4A64" stroke-width="14" stroke-linecap="round" stroke-dasharray="600" stroke-dashoffset="600"/>
              <path id="hoseGlow" d="M 340 380 C 460 280, 610 470, 740 315" stroke="#FFD166" stroke-width="5" stroke-dasharray="22 24" stroke-dashoffset="0"/>
              <circle id="fuelDot" cx="740" cy="315" r="20" fill="#FFD166" stroke="#FF4A64" stroke-width="6"/>
            </svg>
            <div class="info-card" id="infoCard">
              <div class="info-h">5 PIT-STOPS WHILE SLIDING AT 50+ KM/H!</div>
              <div class="info-p">Matt Mullins Tanker M5 mein saath drift karke fuel pipe transfer karte rahe</div>
            </div>
          </div>
        </div>
        <script>
          ${getMayankCameraDriverScript('travel')}
          window.__setFrameTime = (t, dur) => {
            const p = t / Math.max(0.5, dur);
            const cl = document.getElementById('carL');
            const cr = document.getElementById('carR');
            const slideR = __easeOutBack(Math.min(1, Math.max(0, (t - 0.5) / 0.65)));
            const vib = Math.sin(t * 28) * 2.5;
            cl.style.transform = 'translate(' + vib.toFixed(1) + 'px,' + (Math.sin(t * 2) * 10).toFixed(1) + 'px) rotate(-14deg)';
            cr.style.transform = 'translate(' + ((1 - slideR) * 260 + vib).toFixed(1) + 'px,' + (Math.cos(t * 2) * 10).toFixed(1) + 'px) rotate(-14deg)';
            const hp = __easeOutCubic(Math.min(1, Math.max(0, (t - 1.2) / 0.9)));
            document.getElementById('hosePath').setAttribute('stroke-dashoffset', String((1 - hp) * 600));
            document.getElementById('hoseGlow').setAttribute('stroke-dashoffset', String(-t * 140));
            document.getElementById('fuelDot').setAttribute('opacity', String(hp));
          };
        </script>
      </body></html>`;
    },
  },

  {
    id: 'm5_04_v10_vs_g90_power',
    phase: 'reason',
    spokenText: 'Aur yeh junoon purana hai: E60 M5 mein Formula 1 wala V10 tha jo 8,250 RPM cheekhta tha — jabke nayi G90 Hybrid 727 HP aur 2,435 kilo ki beast ban chuki hai!',
    captionLine: 'E60 F1 V10 (8,250 RPM) SE 727 HP G90 HYBRID MONSTER!',
    plateFile: 'office_desk_blur.jpg',
    cameraMove: 'shake',
    titleLine1: 'F1 WALA V10 ENGINE',
    titleLine2: 'SE 727 HP MONSTER!',
    titleLine2Color: '#FFD166',
    sfxCues: [
      { sfx: 'thud', offsetFrac: 0.04, gain: 0.95 },
      { sfx: 'riser', offsetFrac: 0.30, gain: 0.9 },
      { sfx: 'click', offsetFrac: 0.62, gain: 0.95 },
      { sfx: 'pop', offsetFrac: 0.80, gain: 0.9 },
    ],
    renderSceneHtml: async (h: MayankHtmlHelpers) => {
      const [v10Uri, tachUri] = await Promise.all([
        h.loadPropUri('bmw_m5_v10_engine.png'),
        h.loadPropUri('bmw_m5_tachometer.png'),
      ]);
      return `<!doctype html><html><head><style>
        ${h.sharedSceneCss(h.plateDataUri, 'shake')}
        .v10-img {
          position: absolute; left: 42px; top: 34px; width: 530px;
          filter: drop-shadow(0 28px 34px rgba(0,0,0,0.8));
          z-index: 26;
        }
        .tach-wrap {
          position: absolute; right: 44px; top: 105px; width: 430px; height: 430px;
          z-index: 28;
        }
        .tach-img { width: 430px; height: 430px; filter: drop-shadow(0 24px 36px rgba(0,0,0,0.82)); }
        .rpm-badge {
          position: absolute; left: 50%; bottom: 26px; transform: translateX(-50%);
          background: #d92638; color: #fff; font-size: 32px; padding: 6px 20px;
          border-radius: 10px; border: 2px solid #FFD166; white-space: nowrap;
        }
        .stats-grid {
          position: absolute; left: 58px; right: 58px; top: 585px;
          display: flex; gap: 22px; justify-content: space-between;
        }
        .stat-col { flex: 1; display: flex; flex-direction: column; align-items: center; }
        .stat-era {
          font-size: 32px; letter-spacing: 2px; margin-bottom: 10px;
          padding: 6px 20px; border-radius: 10px;
        }
        .weight-bar {
          position: absolute; left: 80px; right: 80px; bottom: 52px;
          background: rgba(15,23,42,0.92); border: 2.5px solid rgba(255,209,102,0.75);
          border-radius: 16px; padding: 16px 28px; text-align: center;
          font-size: 34px; color: #fff; letter-spacing: 1px;
        }
      </style></head><body>
        <div class="world-stage">
          <div class="world-plate" id="worldPlate"></div>
          ${h.renderGlobalOverlays('F1 WALA V10 ENGINE', 'SE 727 HP MONSTER!', '#FFD166', 'E60 F1 V10 (8,250 RPM) SE NAYI 727 HP G90 HYBRID MONSTER!')}
          <div class="prop-stage">
            <img src="${v10Uri}" class="v10-img" id="v10Img" alt="V10 Engine" />
            <div class="tach-wrap" id="tachWrap">
              <img src="${tachUri}" class="tach-img" alt="M Tachometer" />
              <div class="rpm-badge" id="rpmBadge">8,250 RPM!</div>
            </div>

            <div class="stats-grid">
              <div class="stat-col" id="colLeft">
                <div class="stat-era" style="background:#1e3a8a; color:#93c5fd;">E60 · 5.0L V10</div>
                <div class="split-flap-box" style="width:100%;">
                  <div class="split-flap-row">
                    <div class="flap-digit" id="e1">5</div>
                    <div class="flap-digit" id="e2">0</div>
                    <div class="flap-digit" id="e3">7</div>
                    <div class="flap-unit">HP</div>
                  </div>
                  <div class="flap-sub">F1 METALLURGY</div>
                </div>
              </div>

              <div class="stat-col" id="colRight">
                <div class="stat-era" style="background:#991b1b; color:#fde047;">G90 · HYBRID V8</div>
                <div class="split-flap-box" style="width:100%; border-color:#FFD166;">
                  <div class="split-flap-row">
                    <div class="flap-digit" id="g1">0</div>
                    <div class="flap-digit" id="g2">0</div>
                    <div class="flap-digit" id="g3">0</div>
                    <div class="flap-unit" style="color:#3BE07A;">HP</div>
                  </div>
                  <div class="flap-sub">1,000 NM TORQUE</div>
                </div>
              </div>
            </div>

            <div class="weight-bar" id="wBar">G90 HYBRID WEIGHT: <span style="color:#FFD166;">2,435 KG</span> (HEAVIEST M5 EVER!)</div>
          </div>
        </div>
        <script>
          ${getMayankCameraDriverScript('shake')}
          window.__setFrameTime = (t, dur) => {
            const engP = __easeOutBack(Math.min(1, t / 0.52));
            document.getElementById('v10Img').style.transform = 'scale(' + (0.72 + engP * 0.28).toFixed(3) + ') translateY(' + ((1 - engP) * 60 + Math.sin(t * 24) * 2).toFixed(1) + 'px)';
            const tcP = __easeOutBack(Math.min(1, Math.max(0, (t - 0.55) / 0.55)));
            document.getElementById('tachWrap').style.transform = 'scale(' + (0.65 + tcP * 0.35).toFixed(3) + ') rotate(' + (Math.sin(t * 18) * 1.5).toFixed(2) + 'deg)';
            const rev = __easeOutCubic(Math.min(1, Math.max(0, (t - 1.0) / 1.8)));
            document.getElementById('rpmBadge').textContent = Math.round(1200 + rev * 7050).toLocaleString() + ' RPM!';

            const gP = __easeOutCubic(Math.min(1, Math.max(0, (t - 2.2) / 1.8)));
            const gVal = String(Math.round(gP * 727)).padStart(3, '0');
            document.getElementById('g1').textContent = gVal[0];
            document.getElementById('g2').textContent = gVal[1];
            document.getElementById('g3').textContent = gVal[2];

            const wb = __easeOutCubic(Math.min(1, Math.max(0, (t - 3.6) / 0.5)));
            document.getElementById('wBar').style.opacity = String(wb);
          };
        </script>
      </body></html>`;
    },
  },

  {
    id: 'm5_05_fix_cta_subscribe_comment',
    phase: 'fix_music_switch',
    spokenText: 'Track ho ya highway, M5 har daur ki king hai! Aapko E60 V10 pasand hai ya nayi 727 HP wali G90? Comment mein batayein, aur Mr Meer Official ko subscribe karein!',
    captionLine: 'E60 V10 YA NAYI 727 HP G90? COMMENT & SUBSCRIBE MR MEER OFFICIAL!',
    plateFile: 'emerald_tiles.jpg',
    cameraMove: 'pull',
    titleLine1: 'AAPKO KAUNSI PASAND?',
    titleLine2: 'MR MEER OFFICIAL',
    titleLine2Color: '#3BE07A',
    sfxCues: [
      { sfx: 'ding', offsetFrac: 0.03, gain: 0.95 },
      { sfx: 'pop', offsetFrac: 0.28, gain: 0.88 },
      { sfx: 'paper', offsetFrac: 0.52, gain: 0.92 },
      { sfx: 'ding', offsetFrac: 0.80, gain: 0.95 },
    ],
    renderSceneHtml: async (h: MayankHtmlHelpers) => {
      const redSideUri = await h.loadPropUri('bmw_m5_side_red.png');
      return `<!doctype html><html><head><style>
        ${h.sharedSceneCss(h.plateDataUri, 'pull')}
        .red-m5 {
          position: absolute; left: 135px; top: -110px; width: 810px;
          filter: drop-shadow(0 28px 26px rgba(0,0,0,0.82));
          z-index: 24;
        }
        .comment-card {
          position: absolute; left: 72px; right: 72px; top: 615px;
          background: #fffbeb; color: #111827;
          border: 3px solid #FFD166; border-left: 14px solid #d92638;
          border-radius: 20px; padding: 24px 30px;
          box-shadow: 0 26px 52px rgba(0,0,0,0.72);
          z-index: 32;
        }
        .cc-tag { font-size: 26px; letter-spacing: 2.5px; color: #b91c1c; }
        .cc-q {
          font-family: 'MayankSerif', serif; font-weight: 700;
          font-size: 35px; line-height: 1.22; color: #0f172a; margin-top: 6px;
        }
        .sub-btn {
          position: absolute; left: 96px; right: 96px; top: 895px;
          background: linear-gradient(90deg, #dc2626, #ef4444);
          border: 4px solid #ffffff; border-radius: 22px;
          padding: 20px 28px; text-align: center;
          box-shadow: 0 24px 56px rgba(220,38,38,0.62);
          z-index: 34;
        }
        .sub-main { font-size: 46px; letter-spacing: 2px; color: #FFFFFF; }
        .sub-hint { font-size: 26px; letter-spacing: 2px; color: #fde047; margin-top: 2px; }
      </style></head><body>
        <div class="world-stage">
          <div class="world-plate" id="worldPlate"></div>
          ${h.renderGlobalOverlays('AAPKO KAUNSI PASAND?', 'MR MEER OFFICIAL', '#3BE07A', 'E60 V10 YA NAYI G90? COMMENT MEIN BATAYEIN & SUBSCRIBE!')}
          <div class="prop-stage">
            <img src="${redSideUri}" class="red-m5" id="redM5" alt="BMW M5 Red" />
            <div class="comment-card" id="cCard">
              <div class="cc-tag">COMMENT SECTION SAWAL 👇</div>
              <div class="cc-q">E60 V10 ki 8,250 RPM awaaz ya nayi 727 HP wali G90 Hybrid? Apna vote comment karein!</div>
            </div>
            <div class="sub-btn" id="subBtn">
              <div class="sub-main">SUBSCRIBE · MR MEER OFFICIAL</div>
              <div class="sub-hint">ROZANA AISE AMAZING FACT SHORTS</div>
            </div>
          </div>
        </div>
        <script>
          ${getMayankCameraDriverScript('pull')}
          window.__setFrameTime = (t, dur) => {
            const carP = __easeOutBack(Math.min(1, t / 0.65));
            document.getElementById('redM5').style.transform = 'translateX(' + ((1 - carP) * 320).toFixed(1) + 'px) scale(' + (0.94 + carP * 0.06).toFixed(3) + ')';
            const ccP = __easeOutBack(Math.min(1, Math.max(0, (t - 1.1) / 0.55)));
            const cc = document.getElementById('cCard');
            cc.style.opacity = String(Math.min(1, ccP * 1.3));
            cc.style.transform = 'rotate(-1deg) translateY(' + ((1 - ccP) * 70).toFixed(1) + 'px)';
            const sbP = __easeOutBack(Math.min(1, Math.max(0, (t - 2.2) / 0.5)));
            const pulse = 1 + Math.sin(t * 7) * 0.035;
            const sb = document.getElementById('subBtn');
            sb.style.opacity = String(Math.min(1, sbP * 1.4));
            sb.style.transform = 'scale(' + ((0.8 + sbP * 0.2) * pulse).toFixed(3) + ')';
          };
        </script>
      </body></html>`;
    },
  },
];

export async function produceBmwM5MayankShort(params: {
  job: ProductionJob;
  outputDir: string;
  workDir: string;
  updateJob: (progress: number, stage: string, message?: string) => void;
}): Promise<{
  videoUrl: string;
  thumbnailUrl: string;
  downloadName: string;
  probe: ProbeResult;
}> {
  const { job, outputDir, workDir, updateJob } = params;

  const result = await produceMayankTactileShort({
    job,
    beats: BMW_M5_BEATS,
    outputDir,
    updateJob,
    renderThumbnailHtml: async (h) => {
      const [redUri, v10Uri, blueTopUri] = await Promise.all([
        h.loadPropUri('bmw_m5_side_red.png'),
        h.loadPropUri('bmw_m5_v10_engine.png'),
        h.loadPropUri('bmw_m5_topdown_blue.png'),
      ]);
      return `<!doctype html><html><head><style>
        ${h.sharedSceneCss(h.plateDataUri, 'push')}
        html { zoom: 1; }
        .top-vig {
          position: absolute; inset: 0; pointer-events: none;
          background:
            linear-gradient(180deg, rgba(6,8,12,0.88) 0%, rgba(6,8,12,0.38) 28%, rgba(6,8,12,0.08) 54%, rgba(6,8,12,0.92) 100%);
        }
        .hdr { position: absolute; top: 76px; left: 60px; right: 60px; z-index: 30; }
        .kicker {
          display: inline-block; background: #d92638; color: #fff; font-size: 34px; letter-spacing: 3px;
          padding: 10px 24px; border-radius: 10px; border: 2px solid #FFD166; margin-bottom: 14px;
        }
        .h1 { font-size: 112px; line-height: 0.94; color: #FFFFFF; text-shadow: 0 10px 0 #000, 0 22px 40px rgba(0,0,0,0.85); }
        .h2 { font-size: 126px; line-height: 0.94; color: #FFD166; margin-top: 6px; text-shadow: 0 10px 0 #7f1d1d, 0 22px 44px rgba(0,0,0,0.85); }
        .v10 { position: absolute; right: 40px; top: 530px; width: 420px; filter: drop-shadow(0 24px 30px rgba(0,0,0,0.7)); transform: rotate(8deg); z-index: 20; }
        .topcar { position: absolute; left: 50px; top: 540px; width: 320px; filter: drop-shadow(0 24px 30px rgba(0,0,0,0.7)); transform: rotate(-16deg); z-index: 21; }
        .redcar { position: absolute; left: 30px; top: 920px; width: 1020px; filter: drop-shadow(0 36px 36px rgba(0,0,0,0.88)); z-index: 28; }
        .bot-cta {
          position: absolute; left: 68px; right: 68px; bottom: 86px; z-index: 35;
          background: rgba(12,17,28,0.94); border: 4px solid #3BE07A; border-radius: 22px;
          padding: 20px 28px; text-align: center; box-shadow: 0 20px 50px rgba(0,0,0,0.8);
        }
        .bot-main { font-size: 48px; color: #3BE07A; letter-spacing: 2px; }
        .bot-sub { font-size: 30px; color: #FFFFFF; letter-spacing: 2px; margin-top: 2px; }
      </style></head><body>
        <div class="world-stage">
          <div class="world-plate" style="transform:scale(1.04);"></div>
          <div class="top-vig"></div>
          <div class="paper-crease"></div>
          <div class="grain-overlay"></div>
          <div class="hdr">
            <div class="kicker">BMW M5 · GUINNESS RECORD</div>
            <div class="h1">8 GHANTE</div>
            <div class="h2">NONSTOP DRIFT!</div>
          </div>
          <img src="${blueTopUri}" class="topcar" alt="M5 Drift" />
          <img src="${v10Uri}" class="v10" alt="F1 V10" />
          <img src="${redUri}" class="redcar" alt="BMW M5" />
          <div class="bot-cta">
            <div class="bot-main">727 HP vs F1 V10 (8,250 RPM)</div>
            <div class="bot-sub">MR MEER OFFICIAL · COMMENT YOUR PICK 👇</div>
          </div>
        </div>
      </body></html>`;
    },
  });

  await saveProjectCheckpoint({
    jobId: job.id,
    topic: job.title,
    categoryName: job.categoryName,
    format: '9:16',
    targetDurationLabel: '40–48 seconds',
    routeEndpoint: '/api/render-bmw-m5-short',
    status: 'completed',
    progress: 100,
    stage: 'Verified & Ready',
    completedSteps: ['assets_verified', 'voice_ready', 'audio_mastered', 'thumbnail_ready', 'final_mp4_verified'],
    nextStep: 'Completed',
    beatCount: BMW_M5_BEATS.length,
    completedBeats: BMW_M5_BEATS.map((_, i) => i),
    workDir,
    seoPack: BMW_M5_SHORT_SEO_PACK,
    videoUrl: result.videoUrl,
    thumbnailUrl: result.thumbnailUrl,
    downloadName: result.downloadName,
    durationSec: result.probe.durationSec,
    updatedAt: new Date().toISOString(),
  });

  return result;
}
