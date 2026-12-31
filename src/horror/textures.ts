import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createHorrorTextureLibrary(maxAnisotropy: number) {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  function buildWoodPlanks(repeatX: number, repeatY: number): PBRTextureSet {
    const [cCol, ctxCol] = makeCanvas(512);
    const [cBump, ctxBump] = makeCanvas(512);
    const [cRough, ctxRough] = makeCanvas(512);
    const rand = mulberry32(1984);

    ctxCol.fillStyle = '#24160e';
    ctxCol.fillRect(0, 0, 512, 512);
    ctxBump.fillStyle = '#808080';
    ctxBump.fillRect(0, 0, 512, 512);
    ctxRough.fillStyle = '#c8c8c8';
    ctxRough.fillRect(0, 0, 512, 512);

    const rows = 8;
    const h = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * h;
      const offset = (r % 2) * 128 + rand() * 40;
      const cols = 3;
      const w = 512 / cols;
      for (let c = -1; c <= cols; c++) {
        const x = c * w + offset;
        const tone = 24 + Math.floor(rand() * 20);
        ctxCol.fillStyle = `rgb(${tone + 18}, ${tone + 4}, ${Math.max(8, tone - 6)})`;
        ctxCol.fillRect(x + 2, y + 2, w - 4, h - 4);

        const bTone = 120 + Math.floor(rand() * 30);
        ctxBump.fillStyle = `rgb(${bTone},${bTone},${bTone})`;
        ctxBump.fillRect(x + 2, y + 2, w - 4, h - 4);

        // Wood grain streaks
        for (let g = 0; g < 16; g++) {
          const gy = y + 4 + rand() * (h - 8);
          ctxCol.strokeStyle = rand() > 0.5 ? 'rgba(12,7,4,0.45)' : 'rgba(68,42,24,0.22)';
          ctxCol.lineWidth = 1 + rand() * 1.5;
          ctxCol.beginPath();
          ctxCol.moveTo(x + 3, gy);
          ctxCol.bezierCurveTo(
            x + w * 0.3,
            gy + (rand() - 0.5) * 6,
            x + w * 0.7,
            gy + (rand() - 0.5) * 6,
            x + w - 3,
            gy
          );
          ctxCol.stroke();

          ctxBump.strokeStyle = 'rgba(55,55,55,0.45)';
          ctxBump.lineWidth = 1;
          ctxBump.beginPath();
          ctxBump.moveTo(x + 3, gy);
          ctxBump.lineTo(x + w - 3, gy);
          ctxBump.stroke();
        }
      }
      // Plank seam shadow
      ctxCol.fillStyle = '#090503';
      ctxCol.fillRect(0, y, 512, 3);
      ctxBump.fillStyle = '#181818';
      ctxBump.fillRect(0, y, 512, 3);
    }

    // Damp grime & water puddles (lower roughness = wet reflection)
    for (let i = 0; i < 18; i++) {
      const px = rand() * 512;
      const py = rand() * 512;
      const rad = 28 + rand() * 65;
      const gCol = ctxCol.createRadialGradient(px, py, 2, px, py, rad);
      gCol.addColorStop(0, 'rgba(10,12,10,0.48)');
      gCol.addColorStop(1, 'rgba(10,12,10,0)');
      ctxCol.fillStyle = gCol;
      ctxCol.beginPath();
      ctxCol.arc(px, py, rad, 0, Math.PI * 2);
      ctxCol.fill();

      const gRough = ctxRough.createRadialGradient(px, py, 2, px, py, rad);
      gRough.addColorStop(0, 'rgba(35,35,35,0.85)');
      gRough.addColorStop(1, 'rgba(35,35,35,0)');
      ctxRough.fillStyle = gRough;
      ctxRough.beginPath();
      ctxRough.arc(px, py, rad, 0, Math.PI * 2);
      ctxRough.fill();
    }

    return {
      map: configureTex(cCol, true, repeatX, repeatY, aniso),
      bumpMap: configureTex(cBump, false, repeatX, repeatY, aniso),
      roughnessMap: configureTex(cRough, false, repeatX, repeatY, aniso),
    };
  }

  function buildHaveliWall(repeatX: number, repeatY: number): PBRTextureSet {
    const [cCol, ctxCol] = makeCanvas(512);
    const [cBump, ctxBump] = makeCanvas(512);
    const [cRough, ctxRough] = makeCanvas(512);
    const rand = mulberry32(4207);

    // Aged dusty ochre-grey plaster upper wall
    ctxCol.fillStyle = '#3b352d';
    ctxCol.fillRect(0, 0, 512, 512);
    ctxBump.fillStyle = '#909090';
    ctxBump.fillRect(0, 0, 512, 512);
    ctxRough.fillStyle = '#dcdcdc';
    ctxRough.fillRect(0, 0, 512, 512);

    // Subtle vertical colonial wallpaper damask stripes
    for (let x = 0; x < 512; x += 32) {
      ctxCol.fillStyle = x % 64 === 0 ? 'rgba(22,19,16,0.22)' : 'rgba(72,64,52,0.12)';
      ctxCol.fillRect(x, 0, 14, 380);
    }

    // Peeling plaster patches revealing old Indian red brick
    for (let p = 0; p < 12; p++) {
      const px = rand() * 440 + 36;
      const py = rand() * 380 + 30;
      const rx = 18 + rand() * 42;
      const ry = 14 + rand() * 32;
      ctxCol.fillStyle = '#4c211a';
      ctxCol.beginPath();
      ctxCol.ellipse(px, py, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctxCol.fill();

      ctxBump.fillStyle = '#484848';
      ctxBump.beginPath();
      ctxBump.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctxBump.fill();

      // Brick lines inside peeled patch
      ctxCol.strokeStyle = '#24130f';
      ctxCol.lineWidth = 2;
      for (let by = py - ry + 6; by < py + ry - 4; by += 10) {
        ctxCol.beginPath();
        ctxCol.moveTo(px - rx * 0.7, by);
        ctxCol.lineTo(px + rx * 0.7, by);
        ctxCol.stroke();
      }
    }

    // Damp mold creeping up from baseboard
    const dampGrad = ctxCol.createLinearGradient(0, 260, 0, 512);
    dampGrad.addColorStop(0, 'rgba(18,22,16,0)');
    dampGrad.addColorStop(1, 'rgba(14,17,12,0.72)');
    ctxCol.fillStyle = dampGrad;
    ctxCol.fillRect(0, 260, 512, 252);

    // Carved wooden wainscoting bottom panel (bottom 24%)
    ctxCol.fillStyle = '#22150d';
    ctxCol.fillRect(0, 388, 512, 124);
    ctxCol.fillStyle = '#332013';
    ctxCol.fillRect(0, 382, 512, 8);
    ctxBump.fillStyle = '#c8c8c8';
    ctxBump.fillRect(0, 382, 512, 8);
    for (let px = 16; px < 512; px += 96) {
      ctxCol.strokeStyle = '#140b06';
      ctxCol.lineWidth = 4;
      ctxCol.strokeRect(px, 404, 72, 88);
      ctxBump.strokeStyle = '#404040';
      ctxBump.lineWidth = 4;
      ctxBump.strokeRect(px, 404, 72, 88);
    }

    // Plaster crack veins
    ctxCol.strokeStyle = 'rgba(12,10,8,0.65)';
    ctxBump.strokeStyle = 'rgba(20,20,20,0.8)';
    for (let c = 0; c < 18; c++) {
      let cx = rand() * 512;
      let cy = rand() * 360;
      ctxCol.lineWidth = 1.3;
      ctxBump.lineWidth = 1.6;
      ctxCol.beginPath();
      ctxBump.beginPath();
      ctxCol.moveTo(cx, cy);
      ctxBump.moveTo(cx, cy);
      for (let s = 0; s < 6; s++) {
        cx += (rand() - 0.5) * 34;
        cy += rand() * 26;
        ctxCol.lineTo(cx, cy);
        ctxBump.lineTo(cx, cy);
      }
      ctxCol.stroke();
      ctxBump.stroke();
    }

    return {
      map: configureTex(cCol, true, repeatX, repeatY, aniso),
      bumpMap: configureTex(cBump, false, repeatX, repeatY, aniso),
      roughnessMap: configureTex(cRough, false, repeatX, repeatY, aniso),
    };
  }

  function buildStoneCourtyard(repeatX: number, repeatY: number): PBRTextureSet {
    const [cCol, ctxCol] = makeCanvas(512);
    const [cBump, ctxBump] = makeCanvas(512);
    const [cRough, ctxRough] = makeCanvas(512);
    const rand = mulberry32(9911);

    ctxCol.fillStyle = '#0d0f13';
    ctxCol.fillRect(0, 0, 512, 512);
    ctxBump.fillStyle = '#505050';
    ctxBump.fillRect(0, 0, 512, 512);
    ctxRough.fillStyle = '#eaeaea';
    ctxRough.fillRect(0, 0, 512, 512);

    const tile = 64;
    for (let y = 0; y < 512; y += tile) {
      for (let x = 0; x < 512; x += tile) {
        const v = 18 + Math.floor(rand() * 14);
        ctxCol.fillStyle = `rgb(${v}, ${v + 2}, ${v + 5})`;
        ctxCol.fillRect(x + 2, y + 2, tile - 4, tile - 4);
        const bv = 135 + Math.floor(rand() * 45);
        ctxBump.fillStyle = `rgb(${bv},${bv},${bv})`;
        ctxBump.fillRect(x + 2, y + 2, tile - 4, tile - 4);
        if (rand() > 0.55) {
          ctxCol.fillStyle = 'rgba(14,26,12,0.45)';
          ctxCol.beginPath();
          ctxCol.arc(x + rand() * tile, y + rand() * tile, 8 + rand() * 14, 0, Math.PI * 2);
          ctxCol.fill();
        }
      }
    }

    // Subtle rain puddles (moderate sheen, never mirror white)
    for (let i = 0; i < 6; i++) {
      const px = rand() * 512;
      const py = rand() * 512;
      const r = 30 + rand() * 45;
      const rg = ctxRough.createRadialGradient(px, py, 2, px, py, r);
      rg.addColorStop(0, 'rgba(95,95,95,0.85)');
      rg.addColorStop(1, 'rgba(95,95,95,0)');
      ctxRough.fillStyle = rg;
      ctxRough.beginPath();
      ctxRough.arc(px, py, r, 0, Math.PI * 2);
      ctxRough.fill();
    }

    return {
      map: configureTex(cCol, true, repeatX, repeatY, aniso),
      bumpMap: configureTex(cBump, false, repeatX, repeatY, aniso),
      roughnessMap: configureTex(cRough, false, repeatX, repeatY, aniso),
    };
  }

  function buildExteriorStoneBrick(repeatX: number, repeatY: number): PBRTextureSet {
    const [cCol, ctxCol] = makeCanvas(512);
    const [cBump, ctxBump] = makeCanvas(512);
    const [cRough, ctxRough] = makeCanvas(512);
    const rand = mulberry32(3141);

    ctxCol.fillStyle = '#191716';
    ctxCol.fillRect(0, 0, 512, 512);
    ctxBump.fillStyle = '#404040';
    ctxBump.fillRect(0, 0, 512, 512);
    ctxRough.fillStyle = '#e5e5e5';
    ctxRough.fillRect(0, 0, 512, 512);

    const rowH = 32;
    const brickW = 64;
    for (let r = 0; r < 512 / rowH; r++) {
      const y = r * rowH;
      const shift = (r % 2) * (brickW / 2);
      for (let c = -1; c <= 512 / brickW; c++) {
        const x = c * brickW + shift;
        const base = 26 + Math.floor(rand() * 20);
        const warm = Math.floor(rand() * 14);
        ctxCol.fillStyle = `rgb(${base + warm}, ${base + 4}, ${base})`;
        ctxCol.fillRect(x + 2, y + 2, brickW - 4, rowH - 4);
        const bv = 140 + Math.floor(rand() * 55);
        ctxBump.fillStyle = `rgb(${bv},${bv},${bv})`;
        ctxBump.fillRect(x + 2, y + 2, brickW - 4, rowH - 4);
      }
    }

    // Rain streaks & moss weathering
    const moss = ctxCol.createLinearGradient(0, 280, 0, 512);
    moss.addColorStop(0, 'rgba(12,18,11,0)');
    moss.addColorStop(1, 'rgba(12,20,10,0.72)');
    ctxCol.fillStyle = moss;
    ctxCol.fillRect(0, 280, 512, 232);

    return {
      map: configureTex(cCol, true, repeatX, repeatY, aniso),
      bumpMap: configureTex(cBump, false, repeatX, repeatY, aniso),
      roughnessMap: configureTex(cRough, false, repeatX, repeatY, aniso),
    };
  }

  function buildPersianRug(): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(512);
    ctx.fillStyle = '#3f0e14';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#9f7232';
    ctx.lineWidth = 18;
    ctx.strokeRect(22, 22, 468, 468);
    ctx.strokeStyle = '#182436';
    ctx.lineWidth = 10;
    ctx.strokeRect(48, 48, 416, 416);

    // Ornate center mandala
    ctx.save();
    ctx.translate(256, 256);
    for (let i = 0; i < 16; i++) {
      ctx.rotate((Math.PI * 2) / 16);
      ctx.fillStyle = i % 2 === 0 ? '#a16f2d' : '#6c1821';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(36, 130);
      ctx.lineTo(-36, 130);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Dust/ash wear
    const rand = mulberry32(77);
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = `rgba(25,22,20,${rand() * 0.28})`;
      ctx.fillRect(rand() * 512, rand() * 512, 6, 4);
    }
    return configureTex(c, true, 1, 1, aniso);
  }

  function buildHauntedPortrait(variant: number): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(256);
    const bg = ctx.createRadialGradient(128, 108, 12, 128, 128, 150);
    bg.addColorStop(0, variant % 2 === 0 ? '#3c2e24' : '#2c2934');
    bg.addColorStop(1, '#0c0a09');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);

    // Silhouette head + draped saree/coat
    ctx.fillStyle = '#130e0c';
    ctx.beginPath();
    ctx.ellipse(128, 102, 34, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(56, 256);
    ctx.quadraticCurveTo(128, 130, 200, 256);
    ctx.fill();

    // Eerie pale eyes + crimson bindi
    ctx.fillStyle = '#e5dccb';
    ctx.beginPath();
    ctx.arc(114, 98, 4.5, 0, Math.PI * 2);
    ctx.arc(142, 98, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(128, 84, 4, 0, Math.PI * 2);
    ctx.fill();

    // Scratches across canvas
    ctx.strokeStyle = 'rgba(130,20,20,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(90, 74);
    ctx.lineTo(166, 134);
    ctx.moveTo(158, 70);
    ctx.lineTo(94, 140);
    ctx.stroke();

    return configureTex(c, true, 1, 1, aniso);
  }

  function buildOccultSigilTexture(): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(512);
    ctx.clearRect(0, 0, 512, 512);
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(256, 256, 210, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 256, 162, 0, Math.PI * 2);
    ctx.stroke();

    // Tantric hexagram / lotus geometry
    for (let t = 0; t < 2; t++) {
      ctx.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = (i * (Math.PI * 2)) / 3 + (t * Math.PI) / 3;
        const x = 256 + Math.cos(a) * 150;
        const y = 256 + Math.sin(a) * 150;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.fillStyle = '#e879f9';
    ctx.font = 'bold 28px serif';
    ctx.textAlign = 'center';
    ctx.fillText('ॐ काली हवेली', 256, 266);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = aniso;
    tex.needsUpdate = true;
    return tex;
  }

  return {
    woodFloor: buildWoodPlanks(6, 6),
    haveliWall: buildHaveliWall(3, 1),
    courtyardStone: buildStoneCourtyard(8, 8),
    exteriorBrick: buildExteriorStoneBrick(5, 2),
    persianRug: buildPersianRug(),
    portraits: [buildHauntedPortrait(0), buildHauntedPortrait(1), buildHauntedPortrait(2)],
    occultSigil: buildOccultSigilTexture(),
  };
}
