import * as THREE from 'three';

export interface ProceduralTexturePack {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  dirtRoadMap: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  buildingAlbedo: THREE.CanvasTexture[];
  buildingEmissive: THREE.CanvasTexture[];
  houseFacadeMap: THREE.CanvasTexture;
  shopFacadeMap: THREE.CanvasTexture;
  woodDeckMap: THREE.CanvasTexture;
  sandMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  farmFieldMap: THREE.CanvasTexture;
  tireTreadMap: THREE.CanvasTexture;
  shadowBlobMap: THREE.CanvasTexture;
  dashboardMap: THREE.CanvasTexture;
  waterRippleMap: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  options?: { srgb?: boolean; repeatX?: number; repeatY?: number; wrap?: THREE.Wrapping }
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  const wrap = options?.wrap ?? THREE.RepeatWrapping;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  if (options?.repeatX || options?.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.colorSpace = options?.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(8, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const all: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // 1. Asphalt Road Texture (with shoulders, dashed lane markings, double center line, micro-grain)
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 512;
  asphaltCanvas.height = 512;
  const actx = asphaltCanvas.getContext('2d')!;
  actx.fillStyle = '#252932';
  actx.fillRect(0, 0, 512, 512);
  // subtle aggregate grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 28 + Math.floor(Math.random() * 34);
    actx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    actx.fillRect(x, y, 2, 2);
  }
  // subtle tire wear tracks
  actx.fillStyle = 'rgba(12,14,18,0.22)';
  actx.fillRect(72, 0, 62, 512);
  actx.fillRect(164, 0, 62, 512);
  actx.fillRect(286, 0, 62, 512);
  actx.fillRect(378, 0, 62, 512);
  // white edge lines
  actx.fillStyle = '#e5e7eb';
  actx.fillRect(16, 0, 8, 512);
  actx.fillRect(488, 0, 8, 512);
  // double yellow center divider
  actx.fillStyle = '#eab308';
  actx.fillRect(248, 0, 6, 512);
  actx.fillRect(258, 0, 6, 512);
  // dashed lane lines
  actx.fillStyle = '#cbd5e1';
  for (let y = 16; y < 512; y += 96) {
    actx.fillRect(130, y, 6, 48);
    actx.fillRect(376, y, 6, 48);
  }
  const asphaltMap = track(finalizeTexture(asphaltCanvas, maxAnisotropy, { srgb: true }));

  // 2. Asphalt Bump
  const asphaltBumpCanvas = document.createElement('canvas');
  asphaltBumpCanvas.width = 256;
  asphaltBumpCanvas.height = 256;
  const abctx = asphaltBumpCanvas.getContext('2d')!;
  abctx.fillStyle = '#808080';
  abctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const g = 90 + Math.floor(Math.random() * 85);
    abctx.fillStyle = `rgb(${g},${g},${g})`;
    abctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const asphaltBump = track(finalizeTexture(asphaltBumpCanvas, maxAnisotropy, { srgb: false }));

  // 3. Dirt / Gravel Road
  const dirtCanvas = document.createElement('canvas');
  dirtCanvas.width = 256;
  dirtCanvas.height = 256;
  const dctx = dirtCanvas.getContext('2d')!;
  dctx.fillStyle = '#8b6f4e';
  dctx.fillRect(0, 0, 256, 256);
  dctx.fillStyle = 'rgba(92,71,48,0.35)';
  dctx.fillRect(38, 0, 48, 256);
  dctx.fillRect(170, 0, 48, 256);
  for (let i = 0; i < 3500; i++) {
    const c = Math.random() > 0.5 ? '#a28561' : '#6c5338';
    dctx.fillStyle = c;
    dctx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 2, 2);
  }
  const dirtRoadMap = track(finalizeTexture(dirtCanvas, maxAnisotropy, { srgb: true }));

  // 4. Sidewalk Pavers
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 256;
  swCanvas.height = 256;
  const sctx = swCanvas.getContext('2d')!;
  sctx.fillStyle = '#9aa1aa';
  sctx.fillRect(0, 0, 256, 256);
  sctx.strokeStyle = '#6c737d';
  sctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    sctx.beginPath();
    sctx.moveTo(i, 0);
    sctx.lineTo(i, 256);
    sctx.stroke();
    sctx.beginPath();
    sctx.moveTo(0, i);
    sctx.lineTo(256, i);
    sctx.stroke();
  }
  for (let i = 0; i < 1200; i++) {
    sctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    sctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const sidewalkMap = track(finalizeTexture(swCanvas, maxAnisotropy, { srgb: true, repeatX: 2, repeatY: 2 }));

  // 5. Skyscraper Glass Facades (3 distinct architectural palettes + matching night emissive maps!)
  const buildingAlbedo: THREE.CanvasTexture[] = [];
  const buildingEmissive: THREE.CanvasTexture[] = [];
  const palettes = [
    { wall: '#334155', frame: '#1e293b', glass: '#60a5fa', glow: '#fde68a' },
    { wall: '#475569', frame: '#0f172a', glass: '#38bdf8', glow: '#fef08a' },
    { wall: '#57534e', frame: '#292524', glass: '#93c5fd', glow: '#fed7aa' },
  ];

  for (let p = 0; p < palettes.length; p++) {
    const pal = palettes[p];
    const bc = document.createElement('canvas');
    bc.width = 256;
    bc.height = 512;
    const bctx = bc.getContext('2d')!;
    const ec = document.createElement('canvas');
    ec.width = 256;
    ec.height = 512;
    const ectx = ec.getContext('2d')!;

    bctx.fillStyle = pal.wall;
    bctx.fillRect(0, 0, 256, 512);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 256, 512);

    const cols = 8;
    const rows = 20;
    const cw = 256 / cols;
    const ch = 512 / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw + 3;
        const y = r * ch + 4;
        const w = cw - 6;
        const h = ch - 8;
        bctx.fillStyle = pal.frame;
        bctx.fillRect(x - 1, y - 1, w + 2, h + 2);
        const shade = 0.55 + Math.random() * 0.45;
        bctx.fillStyle = pal.glass;
        bctx.globalAlpha = shade;
        bctx.fillRect(x, y, w, h);
        bctx.globalAlpha = 1;

        // Lit office / apartment window at night (~40% lit, varied warmth)
        const litRoll = Math.random();
        if (litRoll > 0.58) {
          ectx.fillStyle = litRoll > 0.85 ? '#dbeafe' : pal.glow;
          ectx.fillRect(x + 1, y + 1, w - 2, h - 2);
        }
      }
    }
    buildingAlbedo.push(track(finalizeTexture(bc, maxAnisotropy, { srgb: true })));
    buildingEmissive.push(track(finalizeTexture(ec, maxAnisotropy, { srgb: true })));
  }

  // 6. Residential / Village House Facade
  const hc = document.createElement('canvas');
  hc.width = 256;
  hc.height = 256;
  const hctx = hc.getContext('2d')!;
  hctx.fillStyle = '#d6d3d1';
  hctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) {
    hctx.fillStyle = 'rgba(0,0,0,0.035)';
    hctx.fillRect(0, i * 42, 256, 2);
  }
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const wx = 26 + c * 80;
      const wy = 40 + r * 105;
      hctx.fillStyle = '#334155';
      hctx.fillRect(wx - 3, wy - 3, 46, 52);
      hctx.fillStyle = '#7dd3fc';
      hctx.fillRect(wx, wy, 40, 46);
      hctx.fillStyle = '#f8fafc';
      hctx.fillRect(wx + 19, wy, 2, 46);
      hctx.fillRect(wx, wy + 22, 40, 2);
    }
  }
  const houseFacadeMap = track(finalizeTexture(hc, maxAnisotropy, { srgb: true }));

  // 7. Shop / Mall Facade
  const shc = document.createElement('canvas');
  shc.width = 256;
  shc.height = 256;
  const shctx = shc.getContext('2d')!;
  shctx.fillStyle = '#e2e8f0';
  shctx.fillRect(0, 0, 256, 256);
  shctx.fillStyle = '#1e293b';
  shctx.fillRect(0, 0, 256, 48);
  shctx.fillStyle = '#f59e0b';
  shctx.fillRect(0, 48, 256, 8);
  shctx.fillStyle = '#38bdf8';
  shctx.fillRect(16, 130, 100, 108);
  shctx.fillRect(140, 130, 100, 108);
  shctx.fillStyle = '#0f172a';
  shctx.fillRect(118, 130, 20, 108);
  const shopFacadeMap = track(finalizeTexture(shc, maxAnisotropy, { srgb: true }));

  // 8. Wood Deck / Bridge Planks
  const wc = document.createElement('canvas');
  wc.width = 256;
  wc.height = 256;
  const wctx = wc.getContext('2d')!;
  wctx.fillStyle = '#785032';
  wctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    wctx.fillStyle = y % 48 === 0 ? '#85583a' : '#6f472b';
    wctx.fillRect(0, y, 256, 21);
    wctx.fillStyle = '#3e2715';
    wctx.fillRect(0, y + 21, 256, 3);
  }
  const woodDeckMap = track(finalizeTexture(wc, maxAnisotropy, { srgb: true }));

  // 9. Desert Sand Ripple
  const sac = document.createElement('canvas');
  sac.width = 256;
  sac.height = 256;
  const sactx = sac.getContext('2d')!;
  sactx.fillStyle = '#d9b37c';
  sactx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 10) {
    sactx.fillStyle = 'rgba(180,130,70,0.22)';
    sactx.fillRect(0, y, 256, 4);
  }
  const sandMap = track(finalizeTexture(sac, maxAnisotropy, { srgb: true, repeatX: 12, repeatY: 12 }));

  // 10. Grass Micro Grain
  const gc = document.createElement('canvas');
  gc.width = 256;
  gc.height = 256;
  const gctx = gc.getContext('2d')!;
  gctx.fillStyle = '#4f7c3c';
  gctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    gctx.fillStyle = Math.random() > 0.5 ? '#5c8d45' : '#406a30';
    gctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 4);
  }
  const grassMap = track(finalizeTexture(gc, maxAnisotropy, { srgb: true, repeatX: 24, repeatY: 24 }));

  // 11. Farm Crop Rows
  const fc = document.createElement('canvas');
  fc.width = 256;
  fc.height = 256;
  const fctx = fc.getContext('2d')!;
  fctx.fillStyle = '#8b6f3b';
  fctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    fctx.fillStyle = '#65a30d';
    fctx.fillRect(x, 0, 10, 256);
  }
  const farmFieldMap = track(finalizeTexture(fc, maxAnisotropy, { srgb: true, repeatX: 4, repeatY: 4 }));

  // 12. Tire Tread
  const tc = document.createElement('canvas');
  tc.width = 128;
  tc.height = 128;
  const tctx = tc.getContext('2d')!;
  tctx.fillStyle = '#18181b';
  tctx.fillRect(0, 0, 128, 128);
  tctx.fillStyle = '#27272a';
  for (let y = 0; y < 128; y += 16) {
    tctx.fillRect(10, y, 42, 8);
    tctx.fillRect(76, y + 6, 42, 8);
  }
  const tireTreadMap = track(finalizeTexture(tc, maxAnisotropy, { srgb: true }));

  // 13. Soft Contact Shadow Blob (under cars/props)
  const sc = document.createElement('canvas');
  sc.width = 128;
  sc.height = 128;
  const shg = sc.getContext('2d')!;
  const grad = shg.createRadialGradient(64, 64, 16, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  shg.fillStyle = grad;
  shg.fillRect(0, 0, 128, 128);
  const shadowBlobMap = track(
    finalizeTexture(sc, maxAnisotropy, {
      srgb: true,
      wrap: THREE.ClampToEdgeWrapping,
    })
  );

  // 14. Cockpit Digital Dashboard Cluster
  const dbc = document.createElement('canvas');
  dbc.width = 512;
  dbc.height = 160;
  const dbctx = dbc.getContext('2d')!;
  dbctx.fillStyle = '#090d16';
  dbctx.fillRect(0, 0, 512, 160);
  // Left RPM dial
  dbctx.strokeStyle = '#06b6d4';
  dbctx.lineWidth = 6;
  dbctx.beginPath();
  dbctx.arc(130, 86, 54, Math.PI * 0.75, Math.PI * 2.25);
  dbctx.stroke();
  // Redline arc
  dbctx.strokeStyle = '#ef4444';
  dbctx.beginPath();
  dbctx.arc(130, 86, 54, Math.PI * 1.9, Math.PI * 2.25);
  dbctx.stroke();
  // Right Speed dial
  dbctx.strokeStyle = '#f59e0b';
  dbctx.beginPath();
  dbctx.arc(382, 86, 54, Math.PI * 0.75, Math.PI * 2.25);
  dbctx.stroke();
  // Center telemetry strip
  dbctx.fillStyle = '#1e293b';
  dbctx.fillRect(212, 34, 88, 92);
  dbctx.fillStyle = '#38bdf8';
  dbctx.font = 'bold 28px monospace';
  dbctx.textAlign = 'center';
  dbctx.fillText('WD', 256, 72);
  dbctx.fillStyle = '#94a3b8';
  dbctx.font = '14px monospace';
  dbctx.fillText('KM/H', 256, 102);
  dbctx.fillStyle = '#e2e8f0';
  dbctx.font = 'bold 16px monospace';
  dbctx.fillText('RPM', 130, 92);
  dbctx.fillText('SPD', 382, 92);
  const dashboardMap = track(
    finalizeTexture(dbc, maxAnisotropy, {
      srgb: true,
      wrap: THREE.ClampToEdgeWrapping,
    })
  );

  // 15. Ocean / Water Ripple Texture
  const wrc = document.createElement('canvas');
  wrc.width = 256;
  wrc.height = 256;
  const wrctx = wrc.getContext('2d')!;
  wrctx.fillStyle = '#0c4a6e';
  wrctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    wrctx.fillStyle = Math.random() > 0.5 ? 'rgba(125,211,252,0.16)' : 'rgba(8,47,73,0.3)';
    wrctx.fillRect(x, y, 18 + Math.random() * 28, 2 + Math.random() * 2);
  }
  const waterRippleMap = track(finalizeTexture(wrc, maxAnisotropy, { srgb: true, repeatX: 28, repeatY: 28 }));

  return {
    asphaltMap,
    asphaltBump,
    dirtRoadMap,
    sidewalkMap,
    buildingAlbedo,
    buildingEmissive,
    houseFacadeMap,
    shopFacadeMap,
    woodDeckMap,
    sandMap,
    grassMap,
    farmFieldMap,
    tireTreadMap,
    shadowBlobMap,
    dashboardMap,
    waterRippleMap,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
